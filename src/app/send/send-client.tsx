
'use client';

import { type SiteContent } from '@/lib/content';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';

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
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Stuck on the first line? Try one of our{' '}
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
          </section>

          {/* Plain, server-rendered explanation of what sending actually does.
              The form above is client-only, so without this the page a
              first-time visitor (or a crawler) sees says almost nothing. */}
          <section
            aria-labelledby="before-you-send"
            className="mt-12 space-y-4 rounded-20px border border-border bg-muted/30 p-6 text-sm leading-relaxed text-muted-foreground"
          >
            <h2 id="before-you-send" className="font-headline text-lg font-semibold text-foreground">
              Before you send
            </h2>
            <ul className="list-disc space-y-2 pl-5">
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
                information, spam and advertising are removed. Each browser can
                send a limited number of messages a day. The full rules are in
                the{' '}
                <Link href="/terms" className="underline hover:text-foreground">Terms of Service</Link>
                .
              </li>
            </ul>
          </section>
        </div>
      </main>
    </div>
  )
}
