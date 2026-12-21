/** The agent's name, the same in every language (a name, so it is not in the words' table). */
export declare const SPRING_NAME = "Spring";
type ChatWords = {
    title: string;
    you: string;
    log: string;
    label: string;
    hint: string;
    send: string;
    sending: string;
    working: string;
    errorTitle: string;
    retry: string;
    emptyTitle: string;
    emptyText: string;
};
export declare const SPRING_CHAT: Record<'da' | 'en' | 'es', ChatWords>;
export {};
