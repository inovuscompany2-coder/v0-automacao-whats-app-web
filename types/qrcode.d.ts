declare module "qrcode" {
  export function toDataURL(text: string): Promise<string>;
  export function toString(text: string, options?: object): Promise<string>;
  export function toBuffer(text: string, options?: object): Promise<Buffer>;
  export function toFile(path: string, text: string, options?: object): Promise<void>;
}
