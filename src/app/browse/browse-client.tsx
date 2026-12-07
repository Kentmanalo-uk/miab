//final
'use client';

import { useEffect, useRef, useLayoutEffect, useState } from 'react';
import { type Recipient } from '@/lib/data';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Search, HelpCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';
import { Button } from '@/components/ui/button';
import { useRecipientContext, BATCH_SIZE } from '@/context/RecipientContext';
import { useDebounce } from '@/hooks/use-debounce';
import { useTheme } from 'next-themes';
import { type SiteContent } from '@/lib/content';
import { AdBanner } from '@/components/ads/AdUnit';
import { AD_SLOTS } from '@/lib/site-config';

function RecipientCard({ recipient, content }: { recipient: Recipient, content: SiteContent }) {
  const { setScrollPosition } = useRecipientContext();
  const { resolvedTheme } = useTheme();

  const defaultImage = resolvedTheme === 'dark' ? content.browseBottleImageDark : content.browseBottleImageLight;
  const hoverImage = resolvedTheme === 'dark' ? content.browseBottleHoverImageDark : content.browseBottleHoverImageLight;


  return (
    <Link
      href={`/bottle/${recipient.name}`}
      key={recipient.name}
      className="group"
      onClick={() => setScrollPosition(window.scrollY)}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="relative h-40 w-40 transform transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
          {defaultImage && <Image
            src={defaultImage}
            alt={`Message bottle for ${recipient.name}`}
            width={160}
            height={160}
            className="h-40 w-40 object-contain"
          />}
          {hoverImage && <Image
            src={hoverImage}
            alt=""
            aria-hidden="true"
            width={160}
            height={160}
            className="absolute inset-0 h-40 w-40 object-contain opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />}
        </div>
        <span className="capitalize font-semibold text-2xl">{recipient.name}</span>
      </div>
      <p className="text-center text-sm text-muted-foreground mt-2">
        {recipient.messageCount} {content.browseNewMessages}
        {recipient.messageCount > 1 ? 's' : ''}
      </p>
    </Link>
  );
}

function RecipientSkeleton() {
  return (
    <div className="flex flex-col items-center gap-2">
      <Skeleton className="h-40 w-40 rounded-full" />
      <Skeleton className="h-6 w-24" />
      <Skeleton className="mx-auto h-4 w-16 mt-2" />
    </div>
  );
}

export function BrowsePageClient({
  content,
  initialRecipients,
}: {
  content: SiteContent;
  initialRecipients: Recipient[];
}) {
  const {
    recipients,
    isLoading,
    isLoadingMore,
    hasMore,
    error,
    searchTerm,
    setSearchTerm,
    loadMore,
    scrollPosition,
    hydrate,
  } = useRecipientContext();

  /**
   * Seed the shared context with what the server already fetched.
   *
   * In an effect, not during render: `hydrate` sets state on the provider, and
   * doing that while this component renders is the "cannot update a component
   * while rendering a different one" error.
   *
   * Until the effect runs — which includes the server render — the list comes
   * straight from the prop. That matters for more than a flash of empty
   * screen: the HTML a crawler receives has to contain the bottles, and an
   * effect never runs during SSR. Sliced to BATCH_SIZE so the server and the
   * first client render agree.
   */
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    hydrate(initialRecipients);
    setIsHydrated(true);
  }, [hydrate, initialRecipients]);

  const visibleRecipients =
    isHydrated || searchTerm
      ? recipients
      : initialRecipients.slice(0, BATCH_SIZE);

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  useIntersectionObserver({
    target: loadMoreRef,
    onIntersect: loadMore,
    enabled: hasMore && !isLoadingMore && !debouncedSearchTerm,
  });

  useLayoutEffect(() => {
    if (scrollPosition > 0) {
      window.scrollTo(0, scrollPosition);
    }
  }, [scrollPosition]);


  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex-1">
        <div className="container mx-auto max-w-2xl px-4 py-8 md:py-16">
          <div className="flex items-center justify-center gap-2 text-center">
            <h1 className="font-headline text-3xl font-bold tracking-tighter sm:text-4xl">
              {content.browseTitle}
            </h1>
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
                  aria-label="About browsing bottles"
                  title="About browsing bottles"
                >
                  <HelpCircle className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[90vw] max-w-md">
                <DialogHeader>
                  <DialogTitle>{content.browseTitle}</DialogTitle>
                  <DialogDescription>
                    How bottles and anonymous messages work.
                  </DialogDescription>
                </DialogHeader>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Every bottle holds the anonymous messages people have written to
                  one name. Open one to read them, or search for a name you have in
                  mind. Some are time capsules that stay sealed until a chosen date.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Want to add your own?{' '}
                  <Link href="/send" className="underline hover:text-foreground">
                    Write a message
                  </Link>{' '}
                  or read our{' '}
                  <Link href="/guides" className="underline hover:text-foreground">
                    writing guides
                  </Link>
                  .
                </p>
              </DialogContent>
            </Dialog>
          </div>
          <div className="sticky top-0 z-10 py-4">
            <div className="relative mx-auto max-w-md">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground z-10" />
              <Input
                type="text"
                placeholder={content.browseSearchPlaceholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10"
              />
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-y-16 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-20">
            {isLoading && !visibleRecipients.length &&
              Array.from({ length: 2 }).map((_, index) => (
                <RecipientSkeleton key={index} />
              ))}

            {visibleRecipients.map((recipient) => (
              <RecipientCard key={recipient.name} recipient={recipient} content={content} />
            ))}

          </div>

          <div ref={loadMoreRef} className="mt-8 flex justify-center">
            {isLoadingMore && (
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 w-full">
                <RecipientSkeleton />
                <RecipientSkeleton />
              </div>
            )}
            {!isLoadingMore && hasMore && !debouncedSearchTerm && (
              <Button onClick={loadMore} variant="outline">{content.browseLoadMore}</Button>
            )}
            {!hasMore && !isLoading && recipients.length > 0 && !debouncedSearchTerm && (
              <p className="text-center text-sm text-muted-foreground">{content.browseEnd}</p>
            )}
            {recipients.length === 0 && !isLoading && searchTerm && (
              <p className="text-center text-muted-foreground">{content.browseNoResults} "{searchTerm}".</p>
            )}
            {error && <p className="text-center text-destructive">{error}</p>}
          </div>

          {/* After the whole grid and the load-more control, never interleaved
              between bottles — an ad sitting inside the feed would sit exactly
              where people tap to open a message. Only rendered once the list
              has actually loaded, so it can't be the only thing on screen. */}
          {!isLoading && recipients.length > 0 && (
            <AdBanner slot={AD_SLOTS.browseFeed} />
          )}
        </div>
      </main>
    </div>
  );
}
