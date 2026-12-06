import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { POLICY_LAST_UPDATED, siteConfig } from '@/lib/site-config';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Disclaimer',
  description:
    'What Message in a Bottle is and is not responsible for: messages written by visitors, the writing guides, links to other sites, advertising and the limits of anonymity.',
  alternates: { canonical: `${siteConfig.url}/disclaimer` },
  openGraph: {
    title: 'Disclaimer | Message in a Bottle',
    description:
      'What Message in a Bottle is and is not responsible for: visitor messages, guides, external links and advertising.',
    url: `${siteConfig.url}/disclaimer`,
    siteName: siteConfig.name,
    type: 'website',
  },
};

const linkClass = 'underline hover:text-foreground';

export default function DisclaimerPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="container mx-auto max-w-2xl px-4 py-8 md:py-16">
        <div className="mb-4">
          <Button asChild variant="link" className="pl-0 text-muted-foreground">
            <Link href="/about">
              <ChevronLeft className="mr-1 h-4 w-4" /> Back to About
            </Link>
          </Button>
        </div>

        <h1 className="font-headline text-3xl font-bold tracking-tighter sm:text-4xl">
          Disclaimer
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: {POLICY_LAST_UPDATED}
        </p>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
          <p>
            Message in a Bottle at {siteConfig.url.replace(/^https:\/\//, '')} is
            a free, independent website run by {siteConfig.operator}. This page
            explains the limits of what the site offers and what it can be held
            responsible for. It sits alongside the{' '}
            <Link href="/terms" className={linkClass}>
              Terms of Service
            </Link>{' '}
            and the{' '}
            <Link href="/privacy" className={linkClass}>
              Privacy Policy
            </Link>
            , which take precedence where they go into more detail.
          </p>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Messages are written by visitors
            </h2>
            <p>
              Every message on the site is written by an anonymous visitor. The
              words, opinions and claims in a message belong to whoever wrote it.
              They are not statements by Message in a Bottle, and they are not
              checked for truth.
            </p>
            <p>
              A name on a bottle is simply what the writer typed. It does not
              mean the message is about, or meant for, any particular real
              person with that name, and nobody is notified when a message is
              addressed to them.
            </p>
            <p>
              Messages are screened automatically for offensive language, and
              ones reported by readers are reviewed and removed if they break the{' '}
              <Link href="/terms" className={linkClass}>
                rules
              </Link>
              . No filter is perfect, so you may still come across something
              upsetting. If you do, use the Report button on the message or{' '}
              <Link href="/contact" className={linkClass}>
                get in touch
              </Link>
              .
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              The guides are not professional advice
            </h2>
            <p>
              The{' '}
              <Link href="/guides" className={linkClass}>
                writing guides
              </Link>{' '}
              cover subjects such as grief, apologies and letters you never
              send. They are written to help with putting feelings into words.
              They are not medical, psychological, legal or other professional
              advice, and they are no substitute for talking to a qualified
              person.
            </p>
            <p className="rounded-20px border border-border bg-muted/40 p-4 text-foreground">
              If you are in crisis or thinking about harming yourself, please
              contact your local emergency number or a crisis line in your
              country right away. A message in a bottle cannot reach anyone who
              can help you in time.
            </p>
            <p>
              The guides are researched and written with care, but they may
              contain mistakes or become out of date. If you spot an error,
              please{' '}
              <Link href="/contact" className={linkClass}>
                tell us
              </Link>{' '}
              so it can be corrected.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Anonymity has limits
            </h2>
            <p>
              Your name is never shown on a message, but anonymity on the
              internet is never absolute. What you write can identify you, and
              the companies that host the site and its database process technical
              data such as IP addresses. A court order or law enforcement request
              can require information to be handed over. The{' '}
              <Link href="/privacy" className={linkClass}>
                Privacy Policy
              </Link>{' '}
              explains exactly what is stored.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Links and embedded content
            </h2>
            <p>
              Some messages include a song played through Spotify, and some
              pages link to other websites. Those services are run by other
              companies with their own terms and privacy practices. Message in a
              Bottle does not control them and is not responsible for their
              content or availability.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Advertising
            </h2>
            <p>
              The site is free to use and may show ads served by Google AdSense
              to help cover hosting costs. Ads are chosen by Google, not by
              Message in a Bottle, and appearing on this site is not an
              endorsement of any advertiser, product or service. Ads are kept
              apart from buttons and messages so they are not clicked by
              accident. You can choose whether ads may be personalized from the
              Cookies link in the site footer.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Donations
            </h2>
            <p>
              Donations through the{' '}
              <Link href="/donate" className={linkClass}>
                support page
              </Link>{' '}
              are voluntary gifts towards running costs. They do not buy any
              feature, priority, removal of other people&apos;s messages or
              other service, and every part of the site stays free either way.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              No guarantee of availability
            </h2>
            <p>
              The site is provided as it is, by one person, without any
              warranty. It may be unavailable at times, features may change, and
              messages may be lost through technical failure. Keep your own copy
              of anything you write that matters to you.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Contact</h2>
            <p>
              Questions about this disclaimer can be sent through the{' '}
              <Link href="/contact" className={linkClass}>
                contact page
              </Link>{' '}
              or by email to{' '}
              <a href={`mailto:${siteConfig.contactEmail}`} className={linkClass}>
                {siteConfig.contactEmail}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
