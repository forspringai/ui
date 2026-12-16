import { type ReactElement, type ReactNode } from 'react';
import { type ShadcnBadgeVariant } from './ui/badge.ts';
export type BoardFact = {
    label: string;
    value: ReactNode;
};
export type BoardCard = {
    id: string;
    title: string;
    /** The title is a link when there is one. */
    href?: string;
    facts?: BoardFact[];
    /** The status as a word, never colour alone. */
    status?: {
        label: string;
        tone?: ShadcnBadgeVariant;
    };
};
export type BoardLane = {
    id: string;
    title: string;
    cards: BoardCard[];
    /** Replaces the kit's "No cards" in an empty lane. */
    emptyTitle?: string;
    emptyText?: string;
};
export type BoardLanesProps = {
    lang?: 'da' | 'en';
    /** The board's name for a screen reader ("Orders by stage"). */
    label: string;
    lanes: BoardLane[];
    /** A card is moved to another lane by its select. The app changes `lanes`. */
    onMove: (cardId: string, toLaneId: string, fromLaneId: string) => void;
    /** The heading level of the lane titles; the cards' titles are one level below. 2 by default. */
    level?: 2 | 3;
};
export declare function BoardLanes(props: BoardLanesProps): ReactElement;
