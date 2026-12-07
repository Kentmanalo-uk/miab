
'use client';

import { type SiteContent } from '@/lib/content';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { HelpCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { DAILY_SEND_LIMIT } from '@/lib/rate-limit';

const SendMessageForm = dynamic(() => import('@/components/SendMessageForm'), {
  ssr: false,
  loading: () => (
    <div className="mx-auto mt-8 max-w-xl">
      <Card>
        <CardContent className="p-6 space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-20 w-full" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
    </div>
  ),
});


export function SendPageClient({ content }: { content: SiteContent }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="flex-1">
        <div className="container mx-auto max-w-2xl px-4 py-8 md:py-16">
          <section
            id="send"
            className="animate-in fade-in-0 duration-500"
            aria-labelledby="send-heading"
          >
            <div className="space-y-2 text-center">
              {/* Promoted from h2 to h1: this is the page's own subject, and
                  the page previously had no h1 at all. */}
              <h1
                id="send-heading"
                className="font-headline text-3xl font-bold tracking-tighter sm:text-4xl"
              >
                {content.sendTitle}
              </h1>
              <p className="text-sm text-muted-foreground">
                {content.sendSubtitle}
              </p>
            </div>
            <SendMessageForm content={content} />
            <div className="mt-4 flex justify-center">
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground"
                    aria-label="Before you send"
                    title="Before you send"
                  >
                    <HelpCircle className="h-5 w-5" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[90vw] max-w-lg max-h-[85dvh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Before you send</DialogTitle>
                    <DialogDescription>
                      How anonymous messages work and what to keep in mind.
                    </DialogDescription>
                  </DialogHeader>
                  <ul className="list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground">
                    <li>
                      <strong className="text-foreground">Your message is public.</strong>{' '}
                      Anyone can find it in{' '}
                      <Link href="/browse" className="underline hover:text-foreground">Browse</Link>{' '}
                      or by opening the bottle for the name you wrote. Write nothing you
                      would not want a stranger to read.
                    </li>
                    <li>
                      <strong className="text-foreground">Nobody is notified.</strong>{' '}
                      The name is just a label on the bottle. If you want a particular
                      person to see your message, copy the link you get after sending
                      and share it with them yourself.
                    </li>
                    <li>
                      <strong className="text-foreground">Your name is never shown.</strong>{' '}
                      No account is needed. Leave out details that would identify you
                      or anyone else, such as surnames, addresses, phone numbers or
                      workplaces.
                    </li>
                    <li>
                      <strong className="text-foreground">You can add extras.</strong>{' '}
                      Pick a date to turn your message into a time capsule that stays
                      sealed until that day. When song search is available, you can
                      also attach a song to play alongside it.
                    </li>
                    <li>
                      <strong className="text-foreground">Deleting later.</strong>{' '}
                      If you are signed in when you send, you can edit or delete the
                      message from your History. Otherwise nothing links it to you, so
                      you would need to{' '}
                      <Link href="/contact" className="underline hover:text-foreground">contact us</Link>{' '}
                      with the link to have it removed.
                    </li>
                    <li>
                      <strong className="text-foreground">Be kind.</strong>{' '}
                      Harassment, threats, hate speech, sharing someone&apos;s private
                      information, spam and advertising are removed. Each person can
                      send up to {DAILY_SEND_LIMIT} messages a day. The full rules are in
                      the{' '}
                      <Link href="/terms" className="underline hover:text-foreground">Terms of Service</Link>
                      .
                    </li>
                  </ul>
                  <p className="pt-2 text-xs text-muted-foreground">
                    Stuck on the first line? Try our{' '}
                    <Link
                      href="/guides/anonymous-message-writing-prompts"
                      className="underline hover:text-foreground"
                    >
                      writing prompts
                    </Link>
                    , or read{' '}
                    <Link
                      href="/guides/writing-anonymously-safely-and-kindly"
                      className="underline hover:text-foreground"
                    >
                      how to write anonymously and safely
                    </Link>
                    .
                  </p>
                </DialogContent>
              </Dialog>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
