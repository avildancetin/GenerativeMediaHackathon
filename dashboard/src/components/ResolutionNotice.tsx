import { useEffect, useRef, useState, type DragEvent } from 'react';
import { CheckCircle2, ImagePlus, Send } from 'lucide-react';
import type { Api } from '../api/client';
import type { Issue, Report } from '../types/contract';
import type { ResolutionNotice } from '../types/proposed';
import { CATEGORY_LABELS } from '../lib/labels';
import { formatDateTime } from '../lib/format';
import { primaryButton } from '../lib/ui';
import { Photo } from './badges';

const MAX_BYTES = 10 * 1024 * 1024;

/** Lets staff send a photo of the repaired spot to everyone who reported a resolved issue. */
export function ResolutionNoticePanel({ api, issue, reports }: { api: Api; issue: Issue; reports: Report[] }) {
  const recipients = new Set(reports.map((r) => r.reporterId).filter((id) => id && id !== 'anonymous')).size;
  const [notice, setNotice] = useState<ResolutionNotice | null | undefined>(undefined); // undefined = loading
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState(
    `Bildirdiğiniz ${CATEGORY_LABELS[issue.category].toLocaleLowerCase('tr')} sorunu onarıldı. Katkınız için teşekkür ederiz!`,
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    api.getResolutionNotice(issue.id).then(
      (n) => !cancelled && setNotice(n),
      () => !cancelled && setNotice(null),
    );
    return () => {
      cancelled = true;
    };
  }, [api, issue.id]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setError('Lütfen bir fotoğraf seçin.');
    if (f.size > MAX_BYTES) return setError('Fotoğraf 10 MB’tan büyük olamaz.');
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    pick(e.dataTransfer.files[0]);
  };

  const send = async () => {
    if (!file) return;
    setSending(true);
    setError(null);
    try {
      setNotice(await api.sendResolutionNotice(issue.id, file, message.trim()));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const before = issue.coverPhotoUrl || reports[0]?.photoUrl;

  return (
    <section className="border-t border-line py-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[13px] font-semibold">İhbarcılara onarımı bildir</span>
        <span className="text-[12px] font-medium text-ink-3 tabular">{recipients} kişi</span>
      </div>

      {notice === undefined ? (
        <p className="m-0 text-[12px] text-ink-3">Yükleniyor…</p>
      ) : notice ? (
        <div className="rounded-xl border border-line p-3">
          <div className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-green">
            <CheckCircle2 size={17} />
            {notice.recipients} ihbarcıya gönderildi
            <span className="ml-auto text-[11.5px] font-normal text-ink-3 tabular">{formatDateTime(notice.sentAt)}</span>
          </div>
          <BeforeAfter before={before} after={notice.photoUrl} issue={issue} />
          {notice.message && <p className="m-0 mt-2.5 text-[12.5px] text-ink-2">“{notice.message}”</p>}
        </div>
      ) : !api.supportsResolutionNotice ? (
        <p className="m-0 rounded-xl bg-subtle px-3 py-2.5 text-[12px] text-ink-2">
          Backend desteği bekleniyor: bu özellik API sözleşmesinde henüz yok.
        </p>
      ) : recipients === 0 ? (
        <p className="m-0 rounded-xl bg-subtle px-3 py-2.5 text-[12px] text-ink-2">
          Bu sorunu bildirenlerin hepsi anonim, bildirim gönderilecek kimse yok.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          {preview ? (
            <>
              <BeforeAfter before={before} after={preview} issue={issue} />
              <button type="button" onClick={() => input.current?.click()} className="self-start text-[12px] font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline">
                Başka fotoğraf seç
              </button>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={2}
                maxLength={280}
                className="resize-none rounded-xl border border-line bg-subtle px-3 py-2 text-[13px] outline-none focus:border-line-strong focus:bg-surface"
                aria-label="İhbarcılara gidecek mesaj"
              />
              <button type="button" onClick={send} disabled={sending || !message.trim()} className={`${primaryButton} w-full disabled:opacity-60`}>
                <Send size={15} />
                {sending ? 'Gönderiliyor…' : `Onarım fotoğrafını ${recipients} ihbarcıya gönder`}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              className="flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-line-strong bg-subtle px-4 py-5 text-center transition-colors hover:border-ink-3 hover:bg-hover"
            >
              <ImagePlus size={22} className="text-ink-2" />
              <span className="text-[13px] font-semibold">Onarım sonrası fotoğrafı seç</span>
              <span className="text-[11.5px] text-ink-3">Sürükleyip bırakabilirsiniz · en fazla 10 MB</span>
            </button>
          )}
          {error && <p className="m-0 text-[12px] text-[#c4343a]">{error}</p>}
        </div>
      )}
    </section>
  );
}

function BeforeAfter({ before, after, issue }: { before?: string; after: string; issue: Issue }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <figure className="m-0">
        <Photo src={before} category={issue.category} className="block aspect-[4/3] w-full rounded-lg object-cover" alt="Önce" />
        <figcaption className="mt-1 text-[11px] text-ink-3">Önce · ihbar edilen</figcaption>
      </figure>
      <figure className="m-0">
        <img src={after} alt="Sonra" className="block aspect-[4/3] w-full rounded-lg object-cover" />
        <figcaption className="mt-1 text-[11px] text-ink-3">Sonra · onarım</figcaption>
      </figure>
    </div>
  );
}
