import { useEffect, useState } from 'react';

import { CheckIcon, CopyIcon } from './icons';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({
  text,
  label = 'Copy',
  iconOnly = false,
  className = '',
  title,
  onCopied,
}: {
  text: string;
  label?: string;
  iconOnly?: boolean;
  className?: string;
  title?: string;
  onCopied?: (ok: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    const ok = await copyText(text);
    setCopied(ok);
    onCopied?.(ok);
  };

  const accessibleLabel = copied ? 'Copied' : (title || label);

  if (iconOnly) {
    return (
      <button
        type="button"
        className={`icon-btn ${className}`.trim()}
        onClick={() => void handleCopy()}
        title={accessibleLabel}
        aria-label={accessibleLabel}
      >
        {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`btn ${className}`.trim()}
      onClick={() => void handleCopy()}
      title={title || label}
    >
      {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
      {copied ? 'Copied' : label}
    </button>
  );
}
