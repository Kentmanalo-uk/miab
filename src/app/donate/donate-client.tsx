'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { type SiteContent } from '@/lib/content';

const PayPalIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" className="mr-2" fill="currentColor">
    <path d="M7.44,2.338H18.335l-2.658,16.632H5.021L7.44,2.338M22.016,8.23l-1.12,6.974a2.52,2.52,0,0,1-2.46,2.155H10.551l-.392,2.445-.052.327a.627.627,0,0,0,.623.73H13.6l.248,1.456H9.132a2.46,2.46,0,0,1-2.459-2.19l3.96-24.639h7.44l.248,1.456H11.2l-.248,1.545h6.3a2.52,2.52,0,0,1,2.459,2.83Z" />
  </svg>
);

// Content is now passed from the server component — no client-side fetch needed
export default function DonatePage({ content }: { content: SiteContent }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="flex flex-1 items-center justify-center">
        <div className="container w-full max-w-md px-4 py-8 md:py-16">
          <Card>
            <CardHeader className="items-center text-center">
              <CreditCard className="h-16 w-16 text-primary" />
              {/* A real h1 rather than CardTitle, which renders a plain div —
                  this page previously had no heading element at all. Styling
                  matches CardTitle exactly. */}
              <h1 className="flex items-center gap-2 pt-2 text-2xl font-semibold leading-none tracking-tight">
                {content.donateTitle}
              </h1>
              <CardDescription className="pt-1">
                {content.donateDescription}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center gap-4">
              <Button asChild size="lg">
                <Link
                  href="https://paypal.me/MikeFernandez255"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full"
                >
                  <PayPalIcon />
                  {content.donateWithPaypal}
                </Link>
              </Button>
            </CardContent>
            <CardFooter className="justify-center">
              <Button variant="outline" asChild>
                <Link href="/about">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  {content.donateBackButton}
                </Link>
              </Button>
            </CardFooter>
          </Card>

          <section
            aria-labelledby="where-it-goes"
            className="mt-8 space-y-3 text-sm leading-relaxed text-muted-foreground"
          >
            <h2 id="where-it-goes" className="font-headline text-lg font-semibold text-foreground">
              Where your support goes
            </h2>
            <p>
              Message in a Bottle is built and run by one person. Writing,
              reading and browsing messages are free, with no account required,
              and they will stay that way whether or not you donate.
            </p>
            <p>
              Keeping it online still costs money: web hosting, the domain name
              and the database that stores every message. Ads help cover part
              of that. Donations cover the rest and buy time to write new
              guides and improve the site.
            </p>
            <p>
              A donation is a voluntary gift. It does not unlock features or
              give any say over other people&apos;s messages. Payments are
              handled by PayPal, so this site never sees your card details. If
              you cannot donate, sharing the site with someone who might need it
              helps just as much.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
