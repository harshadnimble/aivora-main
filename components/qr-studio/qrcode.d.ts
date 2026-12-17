declare module "qrcode" {
  interface QRCodeMatrix {
    size: number;
    get(row: number, column: number): number;
  }

  interface QRCodeResult {
    version: number;
    modules: QRCodeMatrix;
  }

  const QRCode: {
    create(value: string, options: { errorCorrectionLevel: string }): QRCodeResult;
    toDataURL(
      value: string,
      options?: {
        width?: number;
        margin?: number;
        color?: { dark?: string; light?: string };
      },
    ): Promise<string>;
    toString(
      value: string,
      options?: {
        type?: "svg" | "terminal";
        margin?: number;
        color?: { dark?: string; light?: string };
      },
    ): Promise<string>;
  };

  export default QRCode;
}
