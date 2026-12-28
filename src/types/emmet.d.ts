declare module 'emmet' {
  export interface EmmetExpandOptions {
    syntax?: string;
    type?: 'markup' | 'stylesheet';
    options?: Record<string, unknown>;
  }
  export default function expandAbbreviation(
    abbr: string,
    config?: EmmetExpandOptions
  ): string;
}
