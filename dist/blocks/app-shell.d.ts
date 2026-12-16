import { type ReactElement, type ReactNode } from 'react';
import type { AccessLevel, BarOptions, BarProducts, Product, UserMenu } from '../html.ts';
import { type HelpProps } from '../react.ts';
export type AppShellLang = 'da' | 'en';
/** An organisation as orgList() takes it with `links`: its name, your access level there and where its row leads. */
export type AppShellOrg = {
    name: string;
    role: AccessLevel;
    href: string;
    /** The org this page is in. The first org is current when none says so. */
    current?: boolean;
};
export type AppShellProduct = {
    /** The suite's product key (its doll and accent); unset means Forspring. */
    key?: Product;
    /** The product's name as the wordmark ("AppSpring"). */
    name: string;
    /** Where the wordmark leads. Default: the org's home. */
    href?: string;
    /** An app's own brand in the bar (AppSpring): its name, logo and catalog icon replace the product's doll. */
    app?: {
        name: string;
        logo?: string;
        icon?: string;
    };
};
export type AppShellProps = {
    lang: AppShellLang;
    product: AppShellProduct;
    /** The organisations the person has; the switcher shows when there are two or more. */
    orgs: AppShellOrg[];
    /** The person: their name, address, account link, languages and the sign-out POST. */
    user: UserMenu;
    /** The other products this organisation has, for the product switcher; none draws no switcher. */
    products?: BarProducts;
    /** The help link: `{ href }` is a link (a support page); a full HelpProps is the suite's help panel. Unset draws none. */
    help?: {
        href: string;
    } | HelpProps;
    /** The account's people page, shown in the org switcher for owners and admins. */
    peopleHref?: string;
    /** This page's path, so switching org keeps the person's place. */
    path?: string;
    /** The page. Lives in `<main id="main" class="wrap">`. */
    children?: ReactNode;
};
/** The bar's options from the block's props: one place, so the tests can read them without rendering. */
export declare function barOptionsOf(p: AppShellProps): BarOptions;
/** The app bar and the main slot. Put tokens.css, fonts.css and components.css on the page (the bar is the kit's). */
export declare function AppShell(props: AppShellProps): ReactElement;
