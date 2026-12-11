import { useState } from 'react';
import { Languages, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Select } from '@/components/ui/primitives';
import { translateComplaintText } from '@/services/ai';

export function VoiceInputButton({ language, onTranscript }) {
  const [listening, setListening] = useState(false);

  const handleToggle = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.error('Voice input is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        onTranscript(transcript);
        toast.success('Voice transcript added.');
      }
    };
    recognition.onerror = (event) => {
      toast.error(`Microphone error: ${event.error}`);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <Button
      size="sm"
      variant={listening ? 'danger' : 'outline'}
      onClick={handleToggle}
      title="Dictate description using microphone"
    >
      {listening ? <MicOff size={14} /> : <Mic size={14} />}
      {listening ? 'Listening...' : `Voice Input (${language === 'ta' ? 'தமிழ்' : 'EN'})`}
    </Button>
  );
}

export function VoiceReaderAndTranslator({ text, defaultLanguage = 'en' }) {
  const [voiceLang, setVoiceLang] = useState(defaultLanguage);
  const [speaking, setSpeaking] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState(null);
  const [configNotice, setConfigNotice] = useState(null);

  const handleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      toast.error('Text-to-speech is not supported in this browser.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(translated || text);
    utterance.lang = voiceLang === 'ta' ? 'ta-IN' : 'en-IN';
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleTranslate = async (target) => {
    setVoiceLang(target);
    if (target === 'en' && !translated) return;
    setTranslating(true);
    setConfigNotice(null);
    try {
      const res = await translateComplaintText(text, target);
      if (res.translatedText) setTranslated(res.translatedText);
      else setConfigNotice(res.message || 'Configure GOOGLE_TRANSLATE_API_KEY or GEMINI_API_KEY in server/.env.');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="cf-card cf-card-soft" style={{ padding: 12 }}>
      <div className="cf-flex">
        <Languages size={16} style={{ color: 'var(--cf-teal)' }} />
        <Select
          aria-label="Voice and translation language"
          value={voiceLang}
          onChange={(e) => setVoiceLang(e.target.value)}
          style={{ width: 145, height: 33, fontSize: 12 }}
        >
          <option value="en">English (en-IN)</option>
          <option value="ta">Tamil (ta-IN)</option>
        </Select>
        <Button size="sm" variant="outline" onClick={() => handleTranslate(voiceLang)} disabled={translating}>
          {translating ? 'Translating...' : `Translate (${voiceLang === 'ta' ? 'Tamil' : 'English'})`}
        </Button>
        <Button size="sm" variant={speaking ? 'danger' : 'teal'} onClick={handleSpeak}>
          {speaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
          {speaking ? 'Stop Reading' : 'Read Aloud'}
        </Button>
      </div>
      {translated && (
        <div className="cf-alert cf-alert-teal" style={{ marginTop: 10, flexDirection: 'column', gap: 4 }}>
          <strong style={{ fontSize: 11, textTransform: 'uppercase' }}>
            Translated ({voiceLang === 'ta' ? 'Tamil' : 'English'})
          </strong>
          <span>{translated}</span>
        </div>
      )}
      {configNotice && <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--cf-amber)' }}>{configNotice}</p>}
    </div>
  );
}
