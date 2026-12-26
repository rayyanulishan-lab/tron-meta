import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  Camera,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Eye,
  FileCheck2,
  FileKey2,
  FileText,
  Fingerprint,
  IdCard,
  ImagePlus,
  Loader2,
  LockKeyhole,
  Maximize2,
  Plane,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UnlockKeyhole,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { useKycStatus } from '@/hooks/useKycStatus';
import { cn } from '@/lib/utils';

type DocType = 'nid' | 'passport' | 'driving_license' | 'visa';
type PhotoKind = 'front' | 'back' | 'selfie';
type PhotoValue = { blob: Blob; url: string; width: number; height: number; originalName: string };
type QualityFinding = { kind: PhotoKind; passed: boolean; message: string };
type QualityReport = { passed: boolean; missing: string[]; summary: string; findings: QualityFinding[] };
type SubmissionSummary = {
  id: string;
  document_type: DocType;
  document_number: string;
  country: string | null;
  reviewed_at: string | null;
  created_at: string;
};

interface DocumentConfig {
  value: DocType;
  label: string;
  shortLabel: string;
  description: string;
  numberLabel: string;
  numberPlaceholder: string;
  numberPattern: RegExp;
  numberError: string;
  needsBack: boolean;
  frontLabel: string;
  frontHint: string;
  Icon: typeof IdCard;
}

const DOCUMENTS: DocumentConfig[] = [
  {
    value: 'nid',
    label: 'ID card',
    shortLabel: 'ID card',
    description: 'Recommended · government-issued national ID',
    numberLabel: 'ID card number',
    numberPlaceholder: 'Enter the number exactly as shown',
    numberPattern: /^[A-Za-z0-9][A-Za-z0-9 -]{5,29}$/,
    numberError: 'Enter a valid ID card number (6–30 characters)',
    needsBack: true,
    frontLabel: 'Front side',
    frontHint: 'The side with your photo and full name',
    Icon: IdCard,
  },
  {
    value: 'passport',
    label: 'Passport',
    shortLabel: 'Passport',
    description: 'Recommended · photo and information page',
    numberLabel: 'Passport number',
    numberPlaceholder: 'Example: A12345678',
    numberPattern: /^[A-Za-z0-9][A-Za-z0-9 -]{4,19}$/,
    numberError: 'Enter a valid passport number (5–20 characters)',
    needsBack: false,
    frontLabel: 'Passport photo page',
    frontHint: 'Open the passport flat and capture the full photo page',
    Icon: FileText,
  },
  {
    value: 'driving_license',
    label: 'Driving licence',
    shortLabel: 'Driving licence',
    description: 'Valid government-issued driving licence',
    numberLabel: 'Licence number',
    numberPlaceholder: 'Enter your licence number',
    numberPattern: /^[A-Za-z0-9][A-Za-z0-9 /-]{4,29}$/,
    numberError: 'Enter a valid licence number (5–30 characters)',
    needsBack: true,
    frontLabel: 'Front side',
    frontHint: 'The side with your photograph and full name',
    Icon: CreditCard,
  },
  {
    value: 'visa',
    label: 'Residence permit',
    shortLabel: 'Residence permit',
    description: 'Residence permit or visa card',
    numberLabel: 'Permit or visa number',
    numberPlaceholder: 'Enter the permit or visa number',
    numberPattern: /^[A-Za-z0-9][A-Za-z0-9 /-]{3,29}$/,
    numberError: 'Enter a valid permit or visa number (4–30 characters)',
    needsBack: true,
    frontLabel: 'Front side',
    frontHint: 'The side with your photo and permit details',
    Icon: Plane,
  },
];

const STEPS = ['Document', 'Details', 'Photos', 'Selfie', 'Review'];
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MIN_IMAGE_EDGE = 600;
const MAX_DIMENSION = 1800;
const DRAFT_KEY = 'kyc-form-draft';

const detailsSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full legal name').max(100, 'Name is too long'),
  documentNumber: z.string().trim().min(4, 'Enter your document number').max(30, 'Document number is too long'),
  dateOfBirth: z.string().min(1, 'Select your date of birth').refine((value) => {
    const parsed = new Date(`${value}T00:00:00`);
    return !Number.isNaN(parsed.getTime()) && parsed < new Date();
  }, 'Date of birth must be in the past'),
  country: z.string().trim().min(2, 'Enter the issuing country').max(60, 'Country name is too long'),
});

async function prepareImage(file: File): Promise<PhotoValue> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
    throw new Error('Choose a JPG, PNG, HEIC or HEIF image');
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('This photo is over 15 MB. Choose a smaller photo.');

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this photo'));
    reader.onerror = () => reject(new Error('Could not read this photo'));
    reader.readAsDataURL(file);
  });

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('This phone cannot process that format. Please take a new photo or choose JPG/PNG.'));
    element.src = dataUrl;
  });

  if (Math.min(image.naturalWidth, image.naturalHeight) < MIN_IMAGE_EDGE) {
    throw new Error('Photo resolution is too low. Use a clearer image at least 600 px wide and high.');
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not process this photo');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error('Could not process this photo')),
      'image/jpeg',
      0.86,
    );
  });

  return {
    blob,
    url: URL.createObjectURL(blob),
    width: canvas.width,
    height: canvas.height,
    originalName: file.name,
  };
}

function VerificationHeader({ step, onBack }: { step: number; onBack: () => void }) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
        <Button variant="ghost" size="icon" onClick={step === 0 ? () => navigate(-1) : onBack} aria-label="Go back">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">Identity verification</p>
          <p className="text-xs text-muted-foreground">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <LockKeyhole className="h-3.5 w-3.5 text-success" />
          Encrypted
        </div>
      </div>
      <div className="h-0.5 bg-muted">
        <div
          className="h-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>
    </header>
  );
}

function StepHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase text-primary">{eyebrow}</p>
      <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">{title}</h1>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function DocumentChoice({ value, onChange }: { value: DocType; onChange: (value: DocType) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {DOCUMENTS.map((document) => {
        const selected = value === document.value;
        return (
          <Button
            key={document.value}
            type="button"
            variant="outline"
            onClick={() => onChange(document.value)}
            className={cn(
              'h-auto min-h-28 justify-start whitespace-normal rounded-lg border-border/70 bg-card/70 p-4 text-left hover:border-primary/50 hover:bg-card',
              selected && 'border-primary bg-primary/10 ring-1 ring-primary/30',
            )}
          >
            <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground', selected && 'bg-primary text-primary-foreground')}>
              <document.Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground">
                {document.label}
                {selected && <Check className="h-4 w-4 text-primary" />}
              </span>
              <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">{document.description}</span>
            </span>
          </Button>
        );
      })}
    </div>
  );
}

interface PhotoCaptureProps {
  kind: PhotoKind;
  label: string;
  hint: string;
  selfie?: boolean;
  value: PhotoValue | null;
  onChange: (value: PhotoValue | null) => void;
  issue?: string;
}

function PhotoCapture({ kind, label, hint, selfie, value, onChange, issue }: PhotoCaptureProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);

  const chooseFile = async (file?: File) => {
    if (!file) return;
    setProcessing(true);
    try {
      const next = await prepareImage(file);
      if (value) URL.revokeObjectURL(value.url);
      onChange(next);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not process this photo');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border/70 bg-card/70">
      <div className="flex items-start justify-between gap-3 p-4 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{label} <span className="text-primary">*</span></span>
            {value && <span className="inline-flex items-center gap-1 text-xs font-medium text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Ready</span>}
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
        </div>
        <span className="rounded-md bg-muted px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground">{kind}</span>
      </div>
      {issue && <div className="mx-4 mb-3 flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs leading-5 text-destructive"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{issue}</div>}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        capture={selfie ? 'user' : 'environment'}
        className="hidden"
        onChange={(event) => chooseFile(event.target.files?.[0])}
      />
      {value ? (
        <div className="p-4 pt-0">
          <div className="relative aspect-[8/5] overflow-hidden rounded-lg bg-muted">
            <img src={value.url} alt={`${label} preview`} className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-3 rounded border border-primary/70" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-background/95 to-transparent p-3 pt-10">
              <span className="text-xs text-foreground">{value.width} × {value.height} px</span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
                  <RefreshCw className="h-3.5 w-3.5" /> Retake
                </Button>
                <Button type="button" size="icon" variant="destructive" onClick={() => { URL.revokeObjectURL(value.url); onChange(null); }} aria-label={`Remove ${label}`}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3 p-4 pt-0">
          <button
            type="button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
            className="flex h-44 w-full flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-primary/40 bg-background/40 px-6 text-center transition-colors hover:border-primary hover:bg-primary/5 disabled:opacity-60"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              {processing ? <Loader2 className="h-6 w-6 animate-spin" /> : selfie ? <Camera className="h-6 w-6" /> : <ImagePlus className="h-6 w-6" />}
            </span>
            <span className="block text-sm font-semibold text-foreground">{processing ? 'Checking photo…' : `Upload ${label.toLowerCase()}`}</span>
            <span className="block text-xs text-muted-foreground">JPG, PNG, HEIC or WEBP · max 15 MB</span>
          </button>
          <Button type="button" className="h-12 w-full" disabled={processing} onClick={() => inputRef.current?.click()}>
            {selfie ? <Camera /> : <ImagePlus />} Upload {label.toLowerCase()}
          </Button>
        </div>
      )}
    </section>
  );
}

function CaptureGuidance({ selfie = false, passport = false }: { selfie?: boolean; passport?: boolean }) {
  const items = selfie
    ? [
        [Eye, 'Keep your face fully visible'],
        [UserRoundCheck, 'Look directly at the camera'],
        [Sparkles, 'Use even light and remove sunglasses'],
      ]
    : [
        [Maximize2, passport ? 'Keep the complete information page visible' : 'Keep all four document corners visible'],
        [Eye, 'A tilted angle is fine, just keep the text readable'],
        [ScanLine, 'Avoid glare, shadows and screenshots'],
      ];
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {items.map(([Icon, text]) => {
        const ItemIcon = Icon as typeof Eye;
        return (
          <div key={text as string} className="flex items-start gap-2 rounded-md border border-border/50 bg-muted/30 p-3">
            <ItemIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="text-xs leading-5 text-muted-foreground">{text as string}</span>
          </div>
        );
      })}
    </div>
  );
}

function maskDocumentNumber(value: string) {
  const compact = value.replace(/\s/g, '');
  if (compact.length <= 4) return `•••• ${compact.slice(-2)}`;
  return `${compact.slice(0, 2)}${'•'.repeat(Math.min(6, compact.length - 4))}${compact.slice(-2)}`;
}

function formatReviewDate(value: string | null) {
  if (!value) return 'Awaiting review';
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function StatusScreen({ status }: { status: 'pending' | 'verified' }) {
  const navigate = useNavigate();
  const verified = status === 'verified';
  const [submission, setSubmission] = useState<SubmissionSummary | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadSubmission = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (active) setDetailsLoading(false);
        return;
      }
      const { data } = await supabase
        .from('kyc_submissions')
        .select('id,document_type,document_number,country,reviewed_at,created_at')
        .eq('user_id', user.id)
        .eq('status', status)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (active) {
        setSubmission(data);
        setDetailsLoading(false);
      }
    };
    void loadSubmission();
    return () => { active = false; };
  }, [status]);

  const documentLabel = submission
    ? DOCUMENTS.find((item) => item.value === submission.document_type)?.label ?? 'Identity document'
    : 'Identity document';
  const reference = submission ? `KYC-${submission.id.replace(/-/g, '').slice(0, 10).toUpperCase()}` : 'Available after review';

  return (
    <div className="min-h-screen bg-kyc-background font-kyc text-kyc-foreground">
      <header className="border-b border-kyc-border bg-kyc-background/95 backdrop-blur-xl">
        <div className="mx-auto flex h-12 max-w-3xl items-center px-3 sm:h-16 sm:px-6">
          <Button variant="ghost" size="icon" className="text-kyc-muted hover:bg-kyc-panel hover:text-kyc-foreground" onClick={() => navigate(-1)} aria-label="Go back"><ArrowLeft /></Button>
          <span className="flex-1 pr-10 text-center text-sm font-semibold">Identity verification</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-14">
        <div className="text-center">
          <div className={cn('mx-auto flex h-12 w-12 items-center justify-center rounded-full border sm:h-16 sm:w-16', verified ? 'border-kyc-success/30 bg-kyc-success/10 text-kyc-success' : 'border-kyc-accent/35 bg-kyc-accent/10 text-kyc-accent')}>
            {verified ? <BadgeCheck className="h-6 w-6 sm:h-8 sm:w-8" /> : <Clock3 className="h-6 w-6 sm:h-8 sm:w-8" />}
          </div>
          <p className={cn('mt-3 text-[10px] font-bold uppercase tracking-widest sm:mt-5 sm:text-[11px]', verified ? 'text-kyc-success' : 'text-kyc-accent')}>{verified ? 'Verification complete' : 'Review in progress'}</p>
          <h1 className="mt-1.5 text-xl font-bold text-kyc-heading sm:mt-2 sm:text-3xl">{verified ? 'Your identity is verified' : 'Your documents are with our team'}</h1>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-5 text-kyc-muted sm:mt-3 sm:text-sm sm:leading-6">
            {verified
              ? 'AI Trade, investment plans and withdrawals are now available on your account.'
              : 'We securely received your documents. Most reviews are completed within 24 hours.'}
          </p>
        </div>

        <section className="mt-4 overflow-hidden rounded-lg border border-kyc-border bg-kyc-panel shadow-kyc-panel sm:mt-8">
          <div className="flex items-center justify-between border-b border-kyc-border px-3.5 py-2.5 sm:px-5 sm:py-4">
            <div>
              <p className="text-sm font-semibold text-kyc-heading">Verification summary</p>
              <p className="hidden mt-0.5 text-xs text-kyc-muted sm:block">Secure account identity record</p>
            </div>
            <span className={cn('rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide', verified ? 'border-kyc-success/25 bg-kyc-success/10 text-kyc-success' : 'border-kyc-accent/30 bg-kyc-accent/10 text-kyc-accent')}>{verified ? 'Approved' : 'In review'}</span>
          </div>

          {detailsLoading ? (
            <div className="flex h-32 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-kyc-muted" /></div>
          ) : (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-3.5 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-5 sm:p-6">
              <div><dt className="text-[9px] font-medium uppercase tracking-wide text-kyc-muted sm:text-[11px]">Document</dt><dd className="mt-0.5 text-xs font-semibold text-kyc-heading sm:mt-1.5 sm:text-sm">{documentLabel}</dd></div>
              <div><dt className="text-[9px] font-medium uppercase tracking-wide text-kyc-muted sm:text-[11px]">Document number</dt><dd className="mt-0.5 font-mono text-xs font-semibold text-kyc-heading sm:mt-1.5 sm:text-sm">{submission ? maskDocumentNumber(submission.document_number) : 'Protected'}</dd></div>
              <div><dt className="text-[9px] font-medium uppercase tracking-wide text-kyc-muted sm:text-[11px]">Issuing country</dt><dd className="mt-0.5 text-xs font-semibold text-kyc-heading sm:mt-1.5 sm:text-sm">{submission?.country || 'Not provided'}</dd></div>
              <div><dt className="text-[9px] font-medium uppercase tracking-wide text-kyc-muted sm:text-[11px]">Review method</dt><dd className="mt-0.5 text-xs font-semibold text-kyc-heading sm:mt-1.5 sm:text-sm">Manual review</dd></div>
              <div><dt className="text-[9px] font-medium uppercase tracking-wide text-kyc-muted sm:text-[11px]">{verified ? 'Approved on' : 'Submitted on'}</dt><dd className="mt-0.5 text-xs font-semibold leading-4 text-kyc-heading sm:mt-1.5 sm:text-sm">{formatReviewDate(verified ? submission?.reviewed_at ?? null : submission?.created_at ?? null)}</dd></div>
              <div><dt className="text-[9px] font-medium uppercase tracking-wide text-kyc-muted sm:text-[11px]">Reference</dt><dd className="mt-0.5 break-all font-mono text-[10px] font-semibold leading-4 text-kyc-heading sm:mt-1.5 sm:text-xs">{reference}</dd></div>
            </dl>
          )}
        </section>

        <section className="mt-3 grid grid-cols-3 divide-x divide-kyc-border overflow-hidden rounded-lg border border-kyc-border bg-kyc-panel sm:mt-4 sm:block sm:divide-x-0 sm:divide-y">
          <div className="flex flex-col items-center gap-1.5 p-2 text-center sm:flex-row sm:items-start sm:gap-3.5 sm:p-4 sm:text-left">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-kyc-success/10 text-kyc-success"><FileKey2 className="h-3.5 w-3.5" /></span>
            <div><p className="text-[10px] font-semibold leading-3.5 text-kyc-heading sm:text-sm sm:leading-normal">Documents secured</p><p className="mt-0.5 hidden text-xs text-kyc-muted sm:block">Encrypted and restricted to identity review</p></div>
          </div>
          <div className="flex flex-col items-center gap-1.5 p-2 text-center sm:flex-row sm:items-start sm:gap-3.5 sm:p-4 sm:text-left">
            <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', verified ? 'bg-kyc-success/10 text-kyc-success' : 'bg-kyc-accent/10 text-kyc-accent')}>
              {verified ? <CalendarCheck2 className="h-3.5 w-3.5" /> : <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            </span>
            <div><p className="text-[10px] font-semibold leading-3.5 text-kyc-heading sm:text-sm sm:leading-normal">Manual review</p><p className="mt-0.5 hidden text-xs text-kyc-muted sm:block">{verified ? 'Approved by our verification team' : 'Currently being checked by our verification team'}</p></div>
          </div>
          <div className="flex flex-col items-center gap-1.5 p-2 text-center sm:flex-row sm:items-start sm:gap-3.5 sm:p-4 sm:text-left">
            <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', verified ? 'bg-kyc-success/10 text-kyc-success' : 'bg-kyc-muted/10 text-kyc-muted')}><UnlockKeyhole className="h-3.5 w-3.5" /></span>
            <div><p className="text-[10px] font-semibold leading-3.5 text-kyc-heading sm:text-sm sm:leading-normal">Access {verified ? 'unlocked' : 'pending'}</p><p className="mt-0.5 hidden text-xs text-kyc-muted sm:block">AI Trade, investment plans and withdrawals</p></div>
          </div>
        </section>

        <div className="mt-3 flex items-center gap-2 rounded-lg border border-kyc-border bg-kyc-panel/60 px-3 py-2 sm:mt-4 sm:items-start sm:gap-3 sm:p-4">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-kyc-accent" />
          <p className="text-[10px] leading-4 text-kyc-muted sm:text-xs sm:leading-5">Your identity documents remain private and are never displayed publicly.</p>
        </div>

        <Button className="mt-3 h-10 w-full rounded-md bg-kyc-action text-sm font-semibold text-kyc-action-foreground hover:bg-kyc-action/90 sm:mt-6 sm:h-12" onClick={() => navigate('/profile')}>Return to profile</Button>
      </main>
    </div>
  );
}

const KycVerification = () => {
  const navigate = useNavigate();
  const { status, rejectionReason, loading, refresh } = useKycStatus();
  const [step, setStep] = useState(0);
  const [docType, setDocType] = useState<DocType>('nid');
  const [fullName, setFullName] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [country, setCountry] = useState('');
  const [front, setFront] = useState<PhotoValue | null>(null);
  const [back, setBack] = useState<PhotoValue | null>(null);
  const [selfie, setSelfie] = useState<PhotoValue | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [qualityReport, setQualityReport] = useState<QualityReport | null>(null);
  const [draftSubmissionId, setDraftSubmissionId] = useState<string | null>(null);

  const document = useMemo(() => DOCUMENTS.find((item) => item.value === docType) ?? DOCUMENTS[0], [docType]);

  useEffect(() => {
    window.scrollTo(0, 0);
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      if (!saved) return;
      const draft = JSON.parse(saved) as Partial<{ docType: DocType; fullName: string; documentNumber: string; dateOfBirth: string; country: string }>;
      if (draft.docType && DOCUMENTS.some((item) => item.value === draft.docType)) setDocType(draft.docType);
      setFullName(draft.fullName ?? '');
      setDocumentNumber(draft.documentNumber ?? '');
      setDateOfBirth(draft.dateOfBirth ?? '');
      setCountry(draft.country ?? '');
    } catch {
      sessionStorage.removeItem(DRAFT_KEY);
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ docType, fullName, documentNumber, dateOfBirth, country }));
  }, [docType, fullName, documentNumber, dateOfBirth, country]);

  const validateDetails = () => {
    const parsed = detailsSchema.safeParse({ fullName, documentNumber, dateOfBirth, country });
    const errors: Record<string, string> = {};
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => { errors[String(issue.path[0])] = issue.message; });
    }
    if (!document.numberPattern.test(documentNumber.trim())) errors.documentNumber = document.numberError;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const next = () => {
    if (step === 1 && !validateDetails()) return;
    if (step === 2 && (!front || (document.needsBack && !back))) {
      toast.error(document.needsBack ? 'Add clear photos of both sides' : 'Add a clear document photo');
      return;
    }
    if (step === 3 && !selfie) {
      toast.error('Add a clear selfie');
      return;
    }
    setStep((current) => Math.min(STEPS.length - 1, current + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async () => {
    if (!front || !selfie || (document.needsBack && !back) || !validateDetails()) {
      toast.error('Review the missing information before submitting');
      return;
    }
    setSubmitting(true);
    setUploadProgress(0);
    const uploadedPaths: string[] = [];
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate('/auth'); return; }

      const { data: existing } = await (supabase as any)
        .from('kyc_submissions')
        .select('id,status')
        .eq('user_id', user.id)
        .in('status', ['pending', 'verified'])
        .maybeSingle();
      if (existing) throw new Error(existing.status === 'verified' ? 'Your account is already verified' : 'A submission is already under review');

      const submissionId = crypto.randomUUID();
      setDraftSubmissionId(submissionId);
      const photos: Array<[PhotoKind, PhotoValue]> = [['front', front], ['selfie', selfie]];
      if (document.needsBack && back) photos.push(['back', back]);
      let completed = 0;

      const paths = await Promise.all(photos.map(async ([kind, photo]) => {
        const path = `${user.id}/${submissionId}/${kind}.jpg`;
        const { error } = await supabase.storage.from('kyc-documents').upload(path, photo.blob, { contentType: 'image/jpeg', upsert: true });
        if (error) throw new Error(error.message);
        uploadedPaths.push(path);
        completed += 1;
        setUploadProgress(Math.round((completed / photos.length) * 90));
        return [kind, path] as const;
      }));

      const photoPaths = Object.fromEntries(paths) as Partial<Record<PhotoKind, string>>;
      setUploadProgress(92);
      const { data, error } = await supabase.functions.invoke('kyc-preflight', { body: {
        id: submissionId,
        document_type: docType,
        document_number: documentNumber.trim(),
        full_name: fullName.trim(),
        date_of_birth: dateOfBirth,
        country: country.trim(),
        paths: photoPaths,
      } });
      if (error) {
        const context = (error as { context?: Response }).context;
        const payload = context instanceof Response ? await context.clone().json().catch(() => null) as { error?: string } | null : null;
        throw new Error(payload?.error || error.message);
      }
      const result = data as { passed?: boolean; report?: QualityReport; error?: string } | null;
      if (!result?.passed) {
        setQualityReport(result?.report ?? null);
        const failedKinds = result?.report?.findings.filter((item) => !item.passed).map((item) => item.kind) ?? [];
        setStep(failedKinds.length > 0 && failedKinds.every((kind) => kind === 'selfie') ? 3 : 2);
        toast.error(result?.report?.summary || result?.error || 'Some photos need to be retaken');
        return;
      }

      supabase.functions.invoke('telegram-notify', { body: { type: 'insert', table: 'kyc_submissions', record: {
        user_id: user.id, full_name: fullName.trim(), date_of_birth: dateOfBirth, document_type: docType,
        document_number: documentNumber.trim(), country: country.trim(),
      } } }).catch(() => undefined);
      setUploadProgress(100);
      setQualityReport(null);
      setDraftSubmissionId(null);
      sessionStorage.removeItem(DRAFT_KEY);
      toast.success('Identity documents submitted securely');
      await refresh();
      window.scrollTo(0, 0);
    } catch (error) {
      if (uploadedPaths.length > 0) await supabase.storage.from('kyc-documents').remove(uploadedPaths).catch(() => undefined);
      const raw = error instanceof Error ? error.message : '';
      const friendly = /row-level security|policy|unauthorized|permission/i.test(raw)
        ? 'Could not upload your photos. Please try submitting again.'
        : raw || 'Submission failed. Your details are still saved.';
      toast.error(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }
  if (status === 'verified' || status === 'pending') return <StatusScreen status={status} />;

  return (
    <div className="min-h-screen bg-background pb-28 text-foreground">
      <VerificationHeader step={step} onBack={() => setStep((current) => Math.max(0, current - 1))} />
      <main className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10">
        {(status === 'rejected' || status === 'info_requested') && step === 0 && (
          <div className="mb-6 flex gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div><p className="text-sm font-semibold text-destructive">{status === 'info_requested' ? 'More information is needed' : 'We need a new submission'}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{rejectionReason || 'Please use clearer, complete photos and submit again.'}</p></div>
          </div>
        )}

        {step === 0 && (
          <div className="space-y-7">
            <StepHeading eyebrow="Start verification" title="Choose your identity document" description="Use a valid, original government document. The exact photo steps will adapt to your selection." />
            <DocumentChoice value={docType} onChange={(value) => { setDocType(value); setBack(null); }} />
            <div className="flex items-start gap-3 rounded-lg border border-border/60 bg-muted/30 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div><p className="text-sm font-medium">Your information stays private</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Documents are encrypted, restricted to identity review, and never shown publicly.</p></div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-7">
            <StepHeading eyebrow={document.shortLabel} title="Enter your document details" description="Everything must match the document exactly. This reduces review delays." />
            <div className="grid gap-5 rounded-lg border border-border/70 bg-card/70 p-5 sm:grid-cols-2 sm:p-6">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="kyc-name">Full legal name</Label>
                <Input id="kyc-name" autoComplete="name" maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Exactly as printed on the document" aria-invalid={Boolean(fieldErrors.fullName)} />
                {fieldErrors.fullName && <p className="text-xs text-destructive">{fieldErrors.fullName}</p>}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="kyc-number">{document.numberLabel}</Label>
                <Input id="kyc-number" autoCapitalize="characters" maxLength={30} value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value.toUpperCase())} placeholder={document.numberPlaceholder} aria-invalid={Boolean(fieldErrors.documentNumber)} />
                {fieldErrors.documentNumber && <p className="text-xs text-destructive">{fieldErrors.documentNumber}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="kyc-dob">Date of birth</Label>
                <Input id="kyc-dob" type="date" max={new Date().toISOString().split('T')[0]} value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} aria-invalid={Boolean(fieldErrors.dateOfBirth)} />
                {fieldErrors.dateOfBirth && <p className="text-xs text-destructive">{fieldErrors.dateOfBirth}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="kyc-country">Issuing country</Label>
                <Input id="kyc-country" autoComplete="country-name" maxLength={60} value={country} onChange={(event) => setCountry(event.target.value)} placeholder="Country on the document" aria-invalid={Boolean(fieldErrors.country)} />
                {fieldErrors.country && <p className="text-xs text-destructive">{fieldErrors.country}</p>}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <StepHeading eyebrow={`${document.shortLabel} photos`} title={document.needsBack ? 'Photograph both sides' : `Photograph your ${document.shortLabel.toLowerCase()}`} description={document.needsBack ? 'We need the front and back. Use the original document, not a scan or screenshot.' : document.frontHint} />
            <CaptureGuidance passport={docType === 'passport'} />
            {qualityReport && !qualityReport.passed && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4"><p className="text-sm font-semibold text-destructive">Photo check needs attention</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{qualityReport.summary}</p></div>}
            <PhotoCapture kind="front" label={document.frontLabel} hint={document.frontHint} value={front} onChange={(value) => { setFront(value); setQualityReport(null); }} issue={qualityReport?.findings.find((item) => item.kind === 'front' && !item.passed)?.message} />
            {document.needsBack && <PhotoCapture kind="back" label="Back side" hint="The reverse side with all text and security marks" value={back} onChange={(value) => { setBack(value); setQualityReport(null); }} issue={qualityReport?.findings.find((item) => item.kind === 'back' && !item.passed)?.message} />}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <StepHeading eyebrow="Presence check" title="Take a clear selfie" description="Look directly at the camera with your full face visible. You do not need to hold your document." />
            <CaptureGuidance selfie />
            {qualityReport && !qualityReport.passed && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4"><p className="text-sm font-semibold text-destructive">Selfie check needs attention</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{qualityReport.summary}</p></div>}
            <PhotoCapture kind="selfie" label="Verification selfie" hint="Keep your face centered, uncovered and clearly visible" selfie value={selfie} onChange={(value) => { setSelfie(value); setQualityReport(null); }} issue={qualityReport?.findings.find((item) => item.kind === 'selfie' && !item.passed)?.message} />
            <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 p-4">
              <Fingerprint className="h-5 w-5 shrink-0 text-primary" />
              <p className="text-xs leading-5 text-muted-foreground">This clear face photo supports the identity review and is used only for verification.</p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <StepHeading eyebrow="Final review" title="Check everything before submitting" description="Make sure the details match and every photo is clear. You can go back to correct anything." />
            <div className="overflow-hidden rounded-lg border border-border/70 bg-card/70">
              <div className="flex items-center gap-3 border-b border-border/50 p-4">
                <FileCheck2 className="h-5 w-5 text-primary" />
                <div><p className="text-sm font-semibold">{document.label}</p><p className="text-xs text-muted-foreground">{documentNumber}</p></div>
              </div>
              <dl className="grid gap-4 p-4 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">Full legal name</dt><dd className="mt-1 font-medium">{fullName}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Date of birth</dt><dd className="mt-1 font-medium">{dateOfBirth}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Issuing country</dt><dd className="mt-1 font-medium">{country}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Photos attached</dt><dd className="mt-1 font-medium">{document.needsBack ? 'Front, back and selfie' : 'Document and selfie'}</dd></div>
              </dl>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[front, ...(document.needsBack ? [back] : []), selfie].map((photo, index) => photo && (
                <div key={`${photo.originalName}-${index}`} className="overflow-hidden rounded-md border border-border/60 bg-card">
                  <img src={photo.url} alt={`Submission preview ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
                  <p className="p-2 text-center text-[11px] font-medium text-muted-foreground">{index === 0 ? 'Document front' : document.needsBack && index === 1 ? 'Document back' : 'Verification selfie'}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-3 rounded-lg border border-success/25 bg-success/10 p-4">
              <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <p className="text-xs leading-5 text-muted-foreground">By submitting, you confirm these are your details and authorize a secure identity review.</p>
            </div>
          </div>
        )}
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/95 p-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          {step > 0 && <Button variant="outline" className="h-12 px-5" onClick={() => setStep((current) => current - 1)} disabled={submitting}>Back</Button>}
          {step < STEPS.length - 1 ? (
            <Button className="h-12 flex-1" onClick={next}>Continue <ArrowRight /></Button>
          ) : (
            <Button className="relative h-12 flex-1 overflow-hidden" onClick={submit} disabled={submitting}>
              {submitting && <span className="absolute inset-y-0 left-0 bg-primary-foreground/15 transition-[width]" style={{ width: `${uploadProgress}%` }} />}
               <span className="relative flex items-center gap-2">{submitting ? <><Loader2 className="animate-spin" /> {uploadProgress < 92 ? `Uploading ${uploadProgress}%` : 'Checking photo quality…'}</> : <><ShieldCheck /> Check & submit securely</>}</span>
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
};

export default KycVerification;