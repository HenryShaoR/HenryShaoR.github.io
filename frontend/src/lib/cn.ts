import { clsx, type ClassValue } from 'clsx';

/** Join conditional class names (thin alias over clsx used by every component). */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
