declare module "archiver" {
  import type { Readable, Writable } from "node:stream";
  import type { ZlibOptions } from "node:zlib";

  export interface ZipArchiveOptions {
    zlib?: ZlibOptions;
    comment?: string;
    forceLocalTime?: boolean;
    forceZip64?: boolean;
    store?: boolean;
  }

  export class ZipArchive {
    constructor(options?: ZipArchiveOptions);
    on(event: "error", listener: (err: Error) => void): this;
    on(event: string, listener: (...args: unknown[]) => void): this;
    pipe<T extends Writable>(destination: T, options?: { end?: boolean }): T;
    append(source: Readable | Buffer | string, data: { name: string }): this;
    directory(dirpath: string, destpath: string | false): this;
    finalize(): Promise<void>;
  }
}
