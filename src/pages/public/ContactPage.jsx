import { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from '@/components/ui/primitives';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error('Please fill in your name, email, and message.');
      return;
    }
    setSubmitted(true);
    toast.success('Inquiry recorded. Our municipal desk will respond via email.');
  };

  return (
    <div className="cf-container" style={{ maxWidth: 960, padding: '44px 20px' }}>
      <div style={{ marginBottom: 24 }}>
        <p className="cf-eyebrow">Municipal Support</p>
        <h1 className="cf-h2">Contact Us</h1>
      </div>

      <div className="cf-grid-sidebar" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <Card>
          <CardContent className="cf-stack">
            <div className="cf-flex"><MapPin size={18} color="var(--cf-accent)" /><div><strong>CivicFix Command Center</strong><p className="cf-muted">Municipal Annex, Ripon Road</p></div></div>
            <div className="cf-flex"><Phone size={18} color="var(--cf-accent)" /><div><strong>24/7 Helpline</strong><p className="cf-muted">1800-425-2484</p></div></div>
            <div className="cf-flex"><Mail size={18} color="var(--cf-accent)" /><div><strong>Email Support</strong><p className="cf-muted">support@civicfix.gov.example</p></div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Send a Message to Administration</CardTitle></CardHeader>
          <CardContent>
            {submitted ? (
              <div className="cf-alert cf-alert-teal" style={{ flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: 24 }}>
                <p style={{ margin: 0 }}>Thank you, <strong>{name}</strong>. Your message regarding “{subject || 'General Inquiry'}” has been logged.</p>
                <Button variant="outline" onClick={() => { setSubmitted(false); setMessage(''); setSubject(''); }}>Send Another Message</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="cf-stack">
                <div className="cf-grid-2">
                  <div className="cf-field"><Label htmlFor="contact-name">Full Name</Label><Input id="contact-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
                  <div className="cf-field"><Label htmlFor="contact-email">Email Address</Label><Input id="contact-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                </div>
                <div className="cf-field"><Label htmlFor="contact-subject">Subject</Label><Input id="contact-subject" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
                <div className="cf-field"><Label htmlFor="contact-msg">Message</Label><Textarea id="contact-msg" value={message} onChange={(e) => setMessage(e.target.value)} required /></div>
                <div><Button type="submit" variant="teal"><Send size={15} />Submit Message</Button></div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
