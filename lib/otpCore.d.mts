export function generateSixDigitOtp(): string;
export function canonicalExpiry(value: string | number | Date): string;
export function isExpired(expiresAt: string | number | Date, nowMs?: number): boolean;
export function hashOtp(email: string, otp: string, expiresAt: string | number | Date, secret: string): string;
export function safeEqualHex(a: string, b: string): boolean;
