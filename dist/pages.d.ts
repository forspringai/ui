import { type Html, type Lang, type Org, type OrgLink, type PickerOrg } from './html.ts';
import { type Refusal } from './refusals.ts';
/** What a page helper returns: spread it into shell(), and answer with `status`. */
export type StandardPage = {
    status: number;
    title: string;
    narrow: true;
    body: Html;
};
/** Someone who can help: an admin who can add you, an owner who can restart billing. */
export type Person = {
    name?: string;
    email: string;
};
export type OrgChoice = Org & {
    /** Where the org's home in this product is: /o/<slug>/, or the page the person asked for there. */
    href: string;
    /** When the person last used it, from the account; a Date is written in the page's language. */
    lastUsed?: Date | string;
};
export type ChooseOrgOptions = {
    lang: Lang;
    orgs: OrgChoice[];
    /** The product's name, for the lede ("that have DataSpring"). */
    product?: string;
    /** The org this browser used last (a cookie of the product's own, never the server's state):
     *  listed first and tagged "Last used here". */
    lastHere?: string;
};
/** Signed in, several orgs with this product and none in the URL: each org with your access level and when you last used it. */
export declare function chooseOrgPage(o: ChooseOrgOptions): StandardPage;
export type { OrgLink, PickerOrg } from './html.ts';
export type OrgPickerOptions = {
    /** The one language of the page, decided by the caller (the account's or the product's own locale logic). Required:
     *  the picker never reads the browser (no navigator, Accept-Language or cookie) and never draws two languages. */
    lang: Lang;
    /** What is being connected, at the top, by its real display name: a Slack workspace "Acme" with its icon (an image
     *  URL; without one, the name's first letter). */
    connecting?: {
        kind: string;
        name: string;
        icon?: string;
    };
    /** A line under the heading, e.g. "Hvilken organisation skal Slack-workspacet Acme forbindes med?". */
    subtitle?: string;
    /** The line under the list. Default: the choice cannot be changed here later. `false` leaves it out. */
    note?: string | false;
} & ({
    /** The organisations the person may choose, in this order. The picker draws exactly these: the CALLER filters by
     *  role and product (the account by `org_min_role`; Spring's install lists only owner and admin orgs). */
    orgs: PickerOrg[];
    /** Where each choice is posted. Every org is its own form whose one button is the whole row, so choosing needs
     *  no script. */
    action: string;
    /** The field the chosen org's value is sent in (default `org`). */
    name?: string;
    /** Hidden fields every form carries: the CSRF token, the handle of the sign-in request it answers. */
    fields?: Record<string, string>;
} | {
    /** The link mode: each org a row leading to the caller's href (navigation, not a choice the server must trust).
     *  The picker builds no URL from an org. Same filtering rule as `orgs`. */
    links: OrgLink[];
});
/**
 * Choose an organisation (the suite's org picker, hub plan 2026-11-26): the account shows it after sign-in when a
 * product asks for an `org`. At the top, what is being connected; then one row per org (its mark, name and your
 * access level, a chevron). The whole row is the `<button>` of its own POST form (`fields`, then `name`=the org's
 * `value`), so it is server-rendered, works with no script, and Tab / Enter / Space work as for any button. In the
 * link mode (`links`) each row is a link to the caller's href instead. One language per render.
 *
 * One org is no page: the caller skips the step and uses that org. Given one anyway, it draws that single row (the
 * page still reads right); given none, it says there is no organisation to choose, never an empty list.
 */
export declare function orgPicker(o: OrgPickerOptions): Html;
/** The org picker as a page of its own (spread it into shell(), as the other standard pages). */
export declare function orgPickerPage(o: OrgPickerOptions): StandardPage;
export type NoOrgOptions = {
    lang: Lang;
    product?: string;
    /** The signed-in person's address. */
    email?: string;
    /** Who to ask, from the account (the admins of an org that has invited people from your domain, say). */
    ask?: Person[];
    /** "Your Forspring account". */
    accountHref: string;
};
/** Signed in, but in no organisation with this product: who to ask. */
export declare function noOrgPage(o: NoOrgOptions): StandardPage;
export type RefusedOptions = {
    lang: Lang;
    reason: Refusal;
    /** The organisation the request was for, by name. Not shown for not_a_member, which must not tell
     *  an org that exists from one that does not. */
    org?: string;
    /** not_signed_in: the account's sign-in, with the return URL. */
    signInHref?: string;
    /** org_required, not_a_member: your own organisations. */
    orgs?: (Org & {
        href: string;
    })[];
    /** Who can fix it: admins (product_off, not_a_member), owners (org_suspended), people with the
     *  access level (role_too_low). The account names up to three. */
    people?: Person[];
    /** org_suspended: the account's billing page for the org. */
    billingHref?: string;
    /** role_too_low: the access level it needs (the reason code keeps its old name). */
    roleNeeded?: Org['role'];
    /** org_mismatch: the organisation the key or token is for. */
    credentialOrg?: string;
    /** account_unavailable: where "Try again" goes; the same page by default. */
    retryHref?: string;
    /** The exact command that fixes it, for an agent reading the page ("dataspring auth login"). */
    command?: string;
    /** account_unavailable, or any refusal that hid a platform or upstream error: the request's short
     *  ref (hub D-88), shown last as "Fejlkode" / "Reference" for support (D-30). A plain refusal needs
     *  none; its reason, the card's data-reason, is the stable code. */
    ref?: string;
};
/** A refusal, by its reason: what happened, what it means, and the fix (D-17, hub D-99). */
export declare function refusedPage(o: RefusedOptions): StandardPage;
export type SignInFailedOptions = {
    lang: Lang;
    /** The refusal suite-signin returned (its CallbackRefusal, or the start's rate_limited). Any string is safe:
     *  an unknown one, as from a URL, gets the general words. */
    reason: string;
    /** Where "Sign in again" starts a new sign-in (the product's own start, with the page to come back to). None: no button. */
    retryHref?: string;
    /** product_refused's detail from the product's onSignIn hook: the product's own words, shown as given. */
    detail?: string;
    /** The request's short ref, for support (D-30). */
    ref?: string;
};
/**
 * The sign-in failed page (D-80): the same words in every product for each suite-signin refusal, Danish first,
 * never a command (D-35), with "Sign in again" when the product gives its start. Status as the refusal's.
 */
export declare function signInFailedPage(o: SignInFailedOptions): StandardPage;
/** The account did not answer: 503, never a guess (hub one-way-in). The same as refusedPage's account_unavailable. */
export declare function accountUnavailablePage(o: {
    lang: Lang;
    retryHref?: string;
    command?: string;
    ref?: string;
}): StandardPage;
/** What the four pages return: a standard page that names its owner itself, so shell() draws no bar over it. */
export type MailSignInPage = StandardPage & {
    bar: false;
};
/** Who asks, on every one of the four pages. */
export type MailSignInOptions = {
    lang: Lang;
    /** What the person signs in to, by the name its owner gave it: "Partnerportal". */
    name: string;
    /** Whose it is: "Acme A/S". */
    organisation: string;
    /** Whom to ask when it does not work: one mail address or one phone number, as plain text. Anything else (contactHref()
     *  is the check) is not drawn, and the page says to ask your contact at the organisation, as it does with none. */
    contact?: string | undefined;
};
/** The form of a page: where it posts, and the caller's own hidden values (its CSRF token, the request's handle). */
export type MailSignInForm = {
    action: string;
    fields?: Record<string, string> | undefined;
};
/**
 * The link of a contact line: `mailto:` for one mail address, `tel:` for one phone number of 6 to 15 digits, undefined for
 * anything else (a URL, markup, two addresses, a mail address with a `?subject=`). Check a contact with it where it is
 * declared, so the person who writes it hears about a mistake; the pages themselves only leave a wrong one out.
 */
export declare function contactHref(contact: string): string | undefined;
export type MailSignInPageOptions = MailSignInOptions & MailSignInForm & {
    /** The page drawn again: what the person typed. */
    email?: string | undefined;
    /** What was typed is not a mail address by its form. Never "we do not know it". */
    invalid?: boolean | undefined;
    /** What the person comes from, said in one line above the rest: they pressed "sign out", or the session they had is over.
     *  Every end of a session is the one `session-end` (too old, the person removed, the portal closed): the page has no words
     *  for a reason. Anything else draws no line, and neither does a page drawn again with `invalid`. */
    after?: 'sign-out' | 'session-end' | undefined;
};
/** 1. Ask: who asks, one field for the mail address (`email`), one button. */
export declare function mailSignInPage(o: MailSignInPageOptions): MailSignInPage;
export type MailSentPageOptions = MailSignInOptions & MailSignInForm & {
    /** The address as the person typed it, never one that was looked up. */
    email?: string | undefined;
    /** Where a new mail is asked for: page 1. */
    askHref: string;
    /** The code did not work, for whatever reason: wrong, too old, tried too often, or there never was a mail. */
    wrongCode?: boolean | undefined;
    /** How many mails one address can get in an hour, a whole number from 1; anything else is left out. The page then always ends
     *  "no mail?" with it, so a person who asked too often knows why none comes. Give it on every answer or on none: it is the
     *  rule for everybody, and a page that shows it only sometimes tells that somebody asked for this address. */
    mailsPerHour?: number | undefined;
};
/** 2. Sent: the field for the code from the mail (`code`), what to do when no mail comes, and a way to ask again. The same page
 *  for every address, known or not. */
export declare function mailSentPage(o: MailSentPageOptions): MailSignInPage;
export type MailLinkPageOptions = Omit<MailSignInOptions, 'contact'> & MailSignInForm & {
    /** The address the link signs in, when the caller knows it. The page masks it: "k***@globex.example". */
    email?: string | undefined;
};
/** 3. Link: whom the link signs in, and one button. Opening the page uses nothing, so a mail scanner that follows the link
 *  does no harm; the press does. */
export declare function mailLinkPage(o: MailLinkPageOptions): MailSignInPage;
export type MailRefusedPageOptions = MailSignInOptions & {
    /** Where a new mail is asked for: page 1. */
    askHref: string;
};
/** 4. Refused: the one page for every refusal (too many tries, too old, used, no access). It takes no reason, and its status is
 *  one, so that neither tells more than the words do. */
export declare function mailRefusedPage(o: MailRefusedPageOptions): MailSignInPage;
/** The standard pages' words, for test/lang-es.test.ts. Not for products. */
export declare const PAGES_WORDS_FOR_TEST: {
    readonly T: {
        da: {
            chooseTitle: string;
            pickTitle: string;
            pickNote: string;
            pickNone: string;
            chooseText: (p?: string) => string;
            lastHere: string;
            lastUsed: (d: string) => string;
            noOrgTitle: string;
            noOrgText: (who: string | undefined, p?: string) => string;
            askThese: string;
            askSomeone: (p?: string) => string;
            account: string;
            yourOrgs: string;
            canAdd: string;
            admins: string;
            owners: string;
            hasRole: (r: string) => string;
            needs: (r: string) => string;
            orgLine: (o: string) => string;
            keyFor: (o: string) => string;
            signIn: string;
            billing: string;
            retry: string;
            signInAgain: string;
            agent: string;
            mailAsk: (org: string) => string;
            askAfter: {
                'sign-out': string;
                'session-end': string;
            };
            mailLabel: string;
            mailInvalid: string;
            mailSend: string;
            sentTitle: string;
            sentText: (org: string, email?: Html) => Html;
            codeLabel: string;
            codeHint: string;
            codeWrong: string;
            sentNone: string;
            sentLimit: (n: number) => string;
            askAgain: string;
            linkText: (email?: Html) => Html;
            linkNote: string;
            refusedTitle: string;
            refusedText: string;
            refusedWait: string;
            contactMail: (a: Html) => Html;
            contactPhone: (a: Html) => Html;
            contactOrg: (org: string) => Html;
        };
        en: {
            chooseTitle: string;
            pickTitle: string;
            pickNote: string;
            pickNone: string;
            chooseText: (p?: string) => string;
            lastHere: string;
            lastUsed: (d: string) => string;
            noOrgTitle: string;
            noOrgText: (who: string | undefined, p?: string) => string;
            askThese: string;
            askSomeone: (p?: string) => string;
            account: string;
            yourOrgs: string;
            canAdd: string;
            admins: string;
            owners: string;
            hasRole: (r: string) => string;
            needs: (r: string) => string;
            orgLine: (o: string) => string;
            keyFor: (o: string) => string;
            signIn: string;
            billing: string;
            retry: string;
            signInAgain: string;
            agent: string;
            mailAsk: (org: string) => string;
            askAfter: {
                'sign-out': string;
                'session-end': string;
            };
            mailLabel: string;
            mailInvalid: string;
            mailSend: string;
            sentTitle: string;
            sentText: (org: string, email?: Html) => Html;
            codeLabel: string;
            codeHint: string;
            codeWrong: string;
            sentNone: string;
            sentLimit: (n: number) => string;
            askAgain: string;
            linkText: (email?: Html) => Html;
            linkNote: string;
            refusedTitle: string;
            refusedText: string;
            refusedWait: string;
            contactMail: (a: Html) => Html;
            contactPhone: (a: Html) => Html;
            contactOrg: (org: string) => Html;
        };
        es: {
            chooseTitle: string;
            pickTitle: string;
            pickNote: string;
            pickNone: string;
            chooseText: (p?: string) => string;
            lastHere: string;
            lastUsed: (d: string) => string;
            noOrgTitle: string;
            noOrgText: (who: string | undefined, p?: string) => string;
            askThese: string;
            askSomeone: (p?: string) => string;
            account: string;
            yourOrgs: string;
            canAdd: string;
            admins: string;
            owners: string;
            hasRole: (r: string) => string;
            needs: (r: string) => string;
            orgLine: (o: string) => string;
            keyFor: (o: string) => string;
            signIn: string;
            billing: string;
            retry: string;
            signInAgain: string;
            agent: string;
            mailAsk: (org: string) => string;
            askAfter: {
                'sign-out': string;
                'session-end': string;
            };
            mailLabel: string;
            mailInvalid: string;
            mailSend: string;
            sentTitle: string;
            sentText: (org: string, email?: Html) => Html;
            codeLabel: string;
            codeHint: string;
            codeWrong: string;
            sentNone: string;
            sentLimit: (n: number) => string;
            askAgain: string;
            linkText: (email?: Html) => Html;
            linkNote: string;
            refusedTitle: string;
            refusedText: string;
            refusedWait: string;
            contactMail: (a: Html) => Html;
            contactPhone: (a: Html) => Html;
            contactOrg: (org: string) => Html;
        };
    };
    readonly LOCALE: Record<Lang, string>;
};
