export const APP_FILES = "/_app/immutable/";

const NAMED_IN_PAGE = /["']([^"'\s]*\/_app\/immutable\/[^"'\s]+)["']/g;
const OPENED_BY_SCRIPT = /new URL\(\s*["'`]([^"'`\s]+)["'`]\s*,\s*import\.meta\.url\s*\)/g;

export function appFilesIn(text: string, url: string): string[] {
    const names = [...text.matchAll(NAMED_IN_PAGE), ...text.matchAll(OPENED_BY_SCRIPT)];
    return [...new Set(names.map(([, name]) => new URL(name, url).pathname))];
}

export function within<T>(ms: number, wanted: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        const late = setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms);
        wanted.then(resolve, reject).finally(() => clearTimeout(late));
    });
}
