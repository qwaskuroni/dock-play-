import { useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react';
import {
  SITE_CONFIG,
  getWhatsAppUrl,
  isWhatsAppConfigured,
} from '../config/site';

export function ContactSection() {
  const [copied, setCopied] = useState(false);
  const configured = isWhatsAppConfigured();

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONFIG.whatsappDisplay);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable inside restricted contexts
    }
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="scroll-mt-20 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-6 sm:p-8"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-xl">
          <h2
            id="contact-heading"
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Contact Us
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Have a question or want to reach out directly? Message us on WhatsApp or send an email anytime.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          {configured ? (
            <a
              href={getWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-semibold text-sm transition-all whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Chat on WhatsApp</span>
            </a>
          ) : (
            <span
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold text-sm whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>WhatsApp Ready</span>
            </span>
          )}

          <a
            href={`mailto:${SITE_CONFIG.contactEmail}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap"
          >
            <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Email Us</span>
          </a>
        </div>
      </div>

      {/* Contact details row */}
      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 px-4 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">WhatsApp Number</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                {SITE_CONFIG.whatsappDisplay}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyNumber}
            aria-label="Copy WhatsApp number"
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <a
          href={`mailto:${SITE_CONFIG.contactEmail}`}
          className="flex items-center gap-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 hover:border-cyan-400/60 px-4 py-3.5 transition-colors min-w-0"
        >
          <div className="w-10 h-10 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Direct Email</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {SITE_CONFIG.contactEmail}
            </p>
          </div>
        </a>
      </div>

      {!configured && (
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Update your real WhatsApp number in{' '}
          <code className="text-cyan-600 dark:text-cyan-300">src/config/site.ts</code>{' '}
          to activate the direct chat link.
        </p>
      )}
    </section>
  );
}
