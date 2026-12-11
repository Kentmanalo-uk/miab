'use client';
import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import {
  getMessagesPaginated,
  getMessagesForAdminFilter,
  deleteMessage,
  type Message,
} from '@/lib/data';
import { DocumentData } from 'firebase/firestore';
import {
  format,
  startOfDay,
  endOfDay,
  subDays,
  startOfMonth,
} from 'date-fns';
import type { DateRange } from 'react-day-picker';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import Image from 'next/image';
import { CalendarIcon, Search, Trash2, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useIsMobile } from '@/hooks/use-mobile';
import { useDebounce } from '@/hooks/use-debounce';
import { cn } from '@/lib/utils';
import { READ_LIMIT } from '@/lib/read-limits';

const MESSAGES_PER_PAGE = 10;

/** A–Z plus '#' for names that start with a digit, symbol or emoji. */
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz', '#'];

type MatchMode = 'startsWith' | 'contains';

const DATE_PRESETS: { label: string; range: () => DateRange }[] = [
  { label: 'Today', range: () => ({ from: new Date(), to: new Date() }) },
  { label: 'Last 7 days', range: () => ({ from: subDays(new Date(), 6), to: new Date() }) },
  { label: 'Last 30 days', range: () => ({ from: subDays(new Date(), 29), to: new Date() }) },
  { label: 'This month', range: () => ({ from: startOfMonth(new Date()), to: new Date() }) },
];

// The shared Calendar still carries react-day-picker v8 class names; the
// project runs v9, which names range days differently. These are the v9 keys,
// so a selected range is actually highlighted.
const RANGE_CALENDAR_CLASSES = {
  months: 'flex flex-col sm:flex-row gap-4',
  month: 'space-y-3',
  month_caption: 'flex justify-center pt-1 items-center h-7 text-sm font-medium',
  nav: 'absolute inset-x-3 top-3 flex items-center justify-between',
  button_previous: 'h-7 w-7 inline-flex items-center justify-center rounded-md border opacity-60 hover:opacity-100',
  button_next: 'h-7 w-7 inline-flex items-center justify-center rounded-md border opacity-60 hover:opacity-100',
  month_grid: 'w-full border-collapse',
  weekdays: 'flex',
  weekday: 'w-9 text-[0.8rem] font-normal text-muted-foreground',
  week: 'flex w-full mt-1',
  day: 'h-9 w-9 p-0 text-center text-sm',
  day_button: 'h-9 w-9 rounded-md hover:bg-accent hover:text-accent-foreground',
  selected: 'bg-primary text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground',
  range_start: 'rounded-l-md',
  range_end: 'rounded-r-md',
  range_middle: '!bg-accent !text-accent-foreground rounded-none',
  today: 'font-bold underline underline-offset-4',
  outside: 'text-muted-foreground opacity-50',
  disabled: 'text-muted-foreground opacity-30',
};

function describeRange(range: DateRange | undefined) {
  if (!range?.from) return 'Any date';
  const to = range.to ?? range.from;
  if (format(range.from, 'yyyy-MM-dd') === format(to, 'yyyy-MM-dd')) {
    return format(range.from, 'MMM d, yyyy');
  }
  return `${format(range.from, 'MMM d, yyyy')} – ${format(to, 'MMM d, yyyy')}`;
}

function matchesLetter(recipient: string, letter: string) {
  const first = recipient.trim().toLowerCase().charAt(0);
  return letter === '#' ? !/[a-z]/.test(first) : first === letter;
}

export default function AdminMessagesPage() {
  // ── Unfiltered mode: server-side pages straight from Firestore ─────────────
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<DocumentData | null>(null);
  const [page, setPage] = useState(1);
  const [pageHistory, setPageHistory] = useState<(DocumentData | null)[]>([null]);

  // ── Filters ────────────────────────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState('');
  const [matchMode, setMatchMode] = useState<MatchMode>('startsWith');
  const [letter, setLetter] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [isDateOpen, setIsDateOpen] = useState(false);
  const debouncedSearchTerm = useDebounce(searchTerm.trim().toLowerCase(), 400);

  // ── Filtered mode: one date-range read, filtered and paged in the browser ──
  const [rangeMessages, setRangeMessages] = useState<Message[]>([]);
  const [isTruncated, setIsTruncated] = useState(false);
  const [filterPage, setFilterPage] = useState(1);

  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const filtersActive = Boolean(debouncedSearchTerm || letter || dateRange?.from);
  const rangeFrom = dateRange?.from ? startOfDay(dateRange.from) : undefined;
  const rangeTo = dateRange?.from ? endOfDay(dateRange.to ?? dateRange.from) : undefined;
  const rangeKey = `${rangeFrom?.getTime() ?? ''}-${rangeTo?.getTime() ?? ''}`;

  // The part of the name filter Firestore can do itself: a recipient prefix.
  // Recipients are stored lower-cased. '#' (non-letters) and "contains"
  // searches have no prefix, so those scan by date instead.
  const serverPrefix =
    matchMode === 'startsWith' && debouncedSearchTerm
      ? debouncedSearchTerm
      : letter && letter !== '#'
        ? letter
        : undefined;
  const fetchKey = `${serverPrefix ?? ''}|${rangeKey}`;

  const fetchMessages = async (direction: 'next' | 'prev' | 'new' = 'new') => {
    if (direction !== 'new') setIsLoadingMore(true);
    else setIsLoading(true);

    let startDoc: DocumentData | null = null;
    if (direction === 'next') startDoc = lastVisible;
    else if (direction === 'prev' && page > 1) startDoc = pageHistory[page - 2] || null;

    try {
      const { messages: fetched, lastVisible: newLastVisible } = await getMessagesPaginated(
        MESSAGES_PER_PAGE,
        startDoc
      );
      setMessages(fetched);
      if (direction === 'next') {
        setPage((p) => p + 1);
        setPageHistory((prev) => [...prev, newLastVisible]);
      } else if (direction === 'prev') {
        setPage((p) => Math.max(1, p - 1));
        setPageHistory((prev) => prev.slice(0, -1));
      } else {
        setPage(1);
        setPageHistory([null, newLastVisible]);
      }
      setLastVisible(newLastVisible);
    } catch (error) {
      console.error('Failed to fetch messages:', error);
      toast({
        variant: 'destructive',
        title: 'Error Fetching Messages',
        description: 'Could not load messages. Please try again.',
      });
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  const fetchRange = useCallback(async () => {
    setIsLoading(true);
    try {
      const { messages: fetched, truncated } = await getMessagesForAdminFilter({
        prefix: serverPrefix,
        from: rangeFrom,
        to: rangeTo,
      });
      setRangeMessages(fetched);
      setIsTruncated(truncated);
    } catch (error) {
      console.error('Failed to fetch messages for filter:', error);
      toast({
        variant: 'destructive',
        title: 'Error Filtering Messages',
        description: 'Could not load messages for these filters. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
    // fetchKey stands in for serverPrefix/rangeFrom/rangeTo; the dates are new
    // objects on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchKey, toast]);

  // Reads only when the Firestore side of the filter changes (mode, prefix or
  // date range). A "contains" search or a '#' letter is applied to what is
  // already loaded, so typing there costs no reads.
  useEffect(() => {
    if (filtersActive) fetchRange();
    else fetchMessages('new');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersActive, fetchKey]);

  const filteredMessages = useMemo(() => {
    if (!filtersActive) return [];
    return rangeMessages.filter((msg) => {
      const recipient = (msg.recipient ?? '').toLowerCase();
      const content = (msg.content ?? '').toLowerCase();
      if (letter && !matchesLetter(recipient, letter)) return false;
      if (debouncedSearchTerm) {
        if (matchMode === 'startsWith') {
          if (!recipient.trim().startsWith(debouncedSearchTerm)) return false;
        } else if (!recipient.includes(debouncedSearchTerm) && !content.includes(debouncedSearchTerm)) {
          return false;
        }
      }
      return true;
    });
  }, [filtersActive, rangeMessages, letter, debouncedSearchTerm, matchMode]);

  // Any filter change starts again at page 1.
  useEffect(() => {
    setFilterPage(1);
  }, [letter, debouncedSearchTerm, matchMode, rangeKey]);

  const filterPageCount = Math.max(1, Math.ceil(filteredMessages.length / MESSAGES_PER_PAGE));
  const rows = filtersActive
    ? filteredMessages.slice((filterPage - 1) * MESSAGES_PER_PAGE, filterPage * MESSAGES_PER_PAGE)
    : messages;

  const clearFilters = () => {
    setSearchTerm('');
    setLetter(null);
    setDateRange(undefined);
  };

  const handleRowClick = (message: Message) => {
    setSelectedMessage(message);
    setIsViewDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedMessage) return;
    try {
      await deleteMessage(selectedMessage.id);
      toast({
        title: 'Message Deleted',
        description: 'The message has been successfully deleted.',
      });
      if (filtersActive) {
        // Drop it locally rather than re-reading the whole range.
        setRangeMessages((prev) => prev.filter((m) => m.id !== selectedMessage.id));
      } else {
        fetchMessages('new');
      }
    } catch (error) {
      console.error('Failed to delete message:', error);
      toast({
        variant: 'destructive',
        title: 'Error Deleting Message',
        description: 'Could not delete the message. Please try again.',
      });
    } finally {
      setIsDeleteDialogOpen(false);
      setIsViewDialogOpen(false);
      setSelectedMessage(null);
    }
  };

  const handlePrevious = () => {
    if (filtersActive) setFilterPage((p) => Math.max(1, p - 1));
    else if (page > 1) fetchMessages('prev');
  };

  const handleNext = () => {
    if (filtersActive) setFilterPage((p) => Math.min(filterPageCount, p + 1));
    else if (lastVisible) fetchMessages('next');
  };

  const canGoPrev = filtersActive ? filterPage > 1 : page > 1;
  const canGoNext = filtersActive ? filterPage < filterPageCount : Boolean(lastVisible);

  const SkeletonRow = () => (
    <TableRow>
      <TableCell><Skeleton className="h-5 w-24" /></TableCell>
      <TableCell><Skeleton className="h-5 w-full" /></TableCell>
      <TableCell className="text-right"><Skeleton className="ml-auto h-5 w-20" /></TableCell>
    </TableRow>
  );

  const SkeletonCard = () => (
    <div className="space-y-3 p-4">
      <div className="flex justify-between text-sm">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-20" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
    </div>
  );

  const DesktopView = () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Recipient</TableHead>
          <TableHead>Message</TableHead>
          <TableHead className="text-right">Date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((msg) => (
          <TableRow key={msg.id} onClick={() => handleRowClick(msg)} className="cursor-pointer">
            <TableCell className="font-medium capitalize">{msg.recipient}</TableCell>
            <TableCell className="max-w-[250px] truncate md:max-w-[400px]">{msg.content}</TableCell>
            <TableCell className="text-right">
              {msg.timestamp ? format(msg.timestamp, 'MMM d, yyyy') : 'N/A'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const MobileView = () => (
    <div className="divide-y divide-border">
      {rows.map((msg) => (
        <div key={msg.id} onClick={() => handleRowClick(msg)} className="cursor-pointer p-4 active:bg-muted/50">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <p className="font-medium capitalize text-primary">{msg.recipient}</p>
              <p className="text-muted-foreground">{msg.timestamp ? format(msg.timestamp, 'MMM d, yyyy') : 'N/A'}</p>
            </div>
            <p className="line-clamp-2 text-sm text-muted-foreground">{msg.content}</p>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <div className="flex h-full flex-col gap-4">
        <div className="flex items-center">
          <h1 className="text-lg font-semibold md:text-2xl">Messages</h1>
        </div>
        <Card className="flex flex-1 flex-col">
          <CardHeader className="space-y-4">
            <div className="space-y-1.5">
              <CardTitle>All Sent Messages</CardTitle>
              <CardDescription>
                Search by name or text, pick a starting letter, or narrow to a date range.
              </CardDescription>
            </div>

            {/* Search + match mode */}
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={matchMode === 'startsWith' ? 'Recipient name starts with…' : 'Name or message contains…'}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                  aria-label="Search messages"
                />
              </div>
              <Select value={matchMode} onValueChange={(v) => setMatchMode(v as MatchMode)}>
                <SelectTrigger className="sm:w-[220px]" aria-label="Match mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="startsWith">Name starts with</SelectItem>
                  <SelectItem value="contains">Name or message contains</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Starting letter */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Recipient starts with letter</p>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by first letter">
                <Button
                  type="button"
                  size="sm"
                  variant={letter === null ? 'default' : 'outline'}
                  className="h-8 px-2.5"
                  onClick={() => setLetter(null)}
                >
                  All
                </Button>
                {LETTERS.map((l) => (
                  <Button
                    key={l}
                    type="button"
                    size="sm"
                    variant={letter === l ? 'default' : 'outline'}
                    className="h-8 w-8 p-0 uppercase"
                    aria-pressed={letter === l}
                    title={l === '#' ? 'Starts with a number, symbol or emoji' : `Starts with ${l.toUpperCase()}`}
                    onClick={() => setLetter(letter === l ? null : l)}
                  >
                    {l}
                  </Button>
                ))}
              </div>
            </div>

            {/* Date range */}
            <div className="flex flex-wrap items-center gap-2">
              <Popover open={isDateOpen} onOpenChange={setIsDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn('justify-start text-left font-normal', !dateRange?.from && 'text-muted-foreground')}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {describeRange(dateRange)}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <div className="flex flex-wrap gap-1 border-b p-2">
                    {DATE_PRESETS.map((p) => (
                      <Button
                        key={p.label}
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDateRange(p.range());
                          setIsDateOpen(false);
                        }}
                      >
                        {p.label}
                      </Button>
                    ))}
                  </div>
                  <div className="relative">
                    <Calendar
                      mode="range"
                      selected={dateRange}
                      onSelect={setDateRange}
                      numberOfMonths={isMobile ? 1 : 2}
                      defaultMonth={dateRange?.from ?? subDays(new Date(), isMobile ? 0 : 30)}
                      disabled={{ after: new Date() }}
                      classNames={RANGE_CALENDAR_CLASSES}
                    />
                  </div>
                  <div className="flex justify-between border-t p-2">
                    <Button size="sm" variant="ghost" onClick={() => setDateRange(undefined)}>
                      Clear dates
                    </Button>
                    <Button size="sm" onClick={() => setIsDateOpen(false)}>
                      Done
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              {filtersActive && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="mr-1 h-4 w-4" />
                  Clear all filters
                </Button>
              )}
            </div>

            {filtersActive && !isLoading && (
              <p className="text-sm text-muted-foreground">
                {filteredMessages.length} {filteredMessages.length === 1 ? 'message' : 'messages'} found
                {isTruncated && (
                  <span className="text-amber-600 dark:text-amber-400">
                    {' '}· only {READ_LIMIT.adminFilter} messages were searched
                    {serverPrefix ? ` (names starting with “${serverPrefix}”)` : ''}. Type more of the
                    name or pick a narrower date range to see the rest.
                  </span>
                )}
              </p>
            )}
          </CardHeader>

          <CardContent className="flex-1 overflow-auto p-0">
            {isLoading ? (
              isMobile ? (
                <div className="divide-y divide-border">
                  {Array.from({ length: 5 }).map((_, i) => (<SkeletonCard key={i} />))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Recipient</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead className="text-right">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Array.from({ length: MESSAGES_PER_PAGE }).map((_, i) => (<SkeletonRow key={i} />))}
                  </TableBody>
                </Table>
              )
            ) : isMobile ? <MobileView /> : <DesktopView />}
            {rows.length === 0 && !isLoading && (
              <div className="p-8 text-center text-muted-foreground">
                {filtersActive ? 'No messages match these filters.' : 'No messages found.'}
              </div>
            )}
          </CardContent>

          <div className="flex items-center justify-end space-x-2 border-t p-4">
            {isLoading || isLoadingMore ? (
              <div className="flex w-full items-center justify-end space-x-2">
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-20" />
              </div>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={handlePrevious} disabled={!canGoPrev}>
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  {filtersActive ? `Page ${filterPage} of ${filterPageCount}` : `Page ${page}`}
                </span>
                <Button variant="outline" size="sm" onClick={handleNext} disabled={!canGoNext}>
                  Next
                </Button>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* View Message Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="w-[90vw] max-w-md md:max-w-lg lg:max-w-xl">
          <DialogHeader>
            <DialogTitle>Message Details</DialogTitle>
          </DialogHeader>
          {selectedMessage && (
            <ScrollArea className="max-h-[70vh] w-full">
              <div className="grid gap-4 p-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Recipient</p>
                  <p className="capitalize text-muted-foreground">{selectedMessage.recipient}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Date Sent</p>
                  <p className="text-muted-foreground">
                    {selectedMessage.timestamp ? format(selectedMessage.timestamp, "MMM d, yyyy 'at' h:mm a") : 'N/A'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Message</p>
                  <p className="break-words text-muted-foreground">{selectedMessage.content}</p>
                </div>
                {selectedMessage.photo && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Attachment</p>
                    <Image src={selectedMessage.photo} alt="Attached photo" width={500} height={500} className="w-full rounded-md border object-contain" unoptimized />
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
          <DialogFooter className="flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
            <Button variant="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the message from the servers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
