import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import type { ButtonProps } from './Button';

export interface CopyButtonProps extends Omit<ButtonProps, 'onClick' | 'onCopy' | 'onError' | 'children'> {
  value: string;
  children?: string;
  copiedText?: string;
  failedText?: string;
  onCopy?: (value: string) => void;
  onError?: (error: Error) => void;
}

async function writeClipboard(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('浏览器未允许复制');
}

export function CopyButton({
  value,
  children = '复制',
  copiedText = '已复制',
  failedText = '复制失败',
  onCopy,
  onError,
  disabled,
  ...props
}: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    try {
      await writeClipboard(value);
      setState('copied');
      onCopy?.(value);
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error(String(cause));
      setState('error');
      onError?.(error);
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2000);
  }

  const text = state === 'copied' ? copiedText : state === 'error' ? failedText : children;
  return (
    <Button {...props} disabled={disabled} onClick={copy} aria-label={props['aria-label'] ?? (state === 'idle' ? `${children}: ${value}` : text)}>
      {text}
    </Button>
  );
}
