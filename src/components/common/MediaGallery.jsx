import { useState } from 'react';
import { FileText, Film, Image as ImageIcon, Maximize2 } from 'lucide-react';
import { Badge, Modal } from '@/components/ui/primitives';

const STAGE_LABELS = {
  evidence: 'Citizen Evidence',
  before: 'Before Work',
  progress: 'Work Progress',
  after: 'After Work',
  resolution: 'Resolution Proof',
  feedback: 'Citizen Feedback',
  supporting_doc: 'Supporting Doc',
};

export function MediaGallery({ media = [] }) {
  const [preview, setPreview] = useState(null);

  if (media.length === 0) {
    return (
      <p style={{ border: '1px dashed var(--cf-border)', borderRadius: 10, padding: 16, textAlign: 'center', fontSize: 13, color: 'var(--cf-text-muted)' }}>
        No images, videos, or documents uploaded yet.
      </p>
    );
  }

  return (
    <>
      <div className="cf-grid-3">
        {media.map((item) => (
          <div key={item.id} className="cf-card cf-card-soft" style={{ overflow: 'hidden' }}>
            <div style={{ position: 'relative', height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#7c2d1212' }}>
              {item.file_type === 'image' && item.signedUrl ? (
                <img src={item.signedUrl} alt={item.caption || 'Media'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : item.file_type === 'video' && item.signedUrl ? (
                <video src={item.signedUrl} controls style={{ width: '100%', height: '100%', background: '#000', objectFit: 'contain' }} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: 'var(--cf-text-muted)' }}>
                  {item.file_type === 'video' ? <Film size={28} /> : item.file_type === 'document' ? <FileText size={28} /> : <ImageIcon size={28} />}
                  <span style={{ fontSize: 12 }}>Stored in MongoDB</span>
                </div>
              )}

              {item.signedUrl && item.file_type === 'image' && (
                <button
                  type="button"
                  onClick={() => setPreview(item)}
                  style={{ position: 'absolute', right: 8, top: 8, background: 'rgba(60, 29, 11, 0.82)', color: '#fff', border: 'none', borderRadius: 6, padding: 6, cursor: 'pointer' }}
                  title="Preview full size"
                >
                  <Maximize2 size={14} />
                </button>
              )}
            </div>

            <div className="cf-between" style={{ padding: '10px 12px' }}>
              <Badge variant="teal">{STAGE_LABELS[item.media_stage] || item.media_stage}</Badge>
              {item.signedUrl && item.file_type === 'document' && (
                <a href={item.signedUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 600, color: 'var(--cf-teal)', textDecoration: 'underline' }}>
                  Open PDF
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.caption || 'Media Preview'} large>
        {preview?.signedUrl && (
          <img
            src={preview.signedUrl}
            alt={preview.caption || 'Preview'}
            style={{ maxHeight: '72vh', width: '100%', objectFit: 'contain', borderRadius: 10 }}
          />
        )}
      </Modal>
    </>
  );
}
