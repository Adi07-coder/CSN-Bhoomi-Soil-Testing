import React, { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import { useLanguage, type Language } from '../context/LanguageContext';
import { downloadSoilReportPdf } from '../utils/generateSoilReportPdf';
import type { Farm, FarmProfile } from '../types';

interface PdfDownloadButtonProps {
  farm: Farm;
  farmProfile?: FarmProfile | null;
  analysisData?: any;
  recommendations?: any;
  className?: string;
}

export default function PdfDownloadButton({
  farm,
  farmProfile,
  analysisData,
  recommendations,
  className = '',
}: PdfDownloadButtonProps) {
  const { language, t } = useLanguage();
  const [pdfLang, setPdfLang] = useState<Language>(language);
  const [isGenerating, setIsGenerating] = useState(false);

  // Sync default PDF language whenever page language changes
  useEffect(() => {
    setPdfLang(language);
  }, [language]);

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      await downloadSoilReportPdf({
        farm,
        farmProfile,
        analysisData,
        recommendations,
        language: pdfLang,
      });
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      alert(t('notifications.operationFailed', 'Could not generate PDF report. Please try again.'));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className={`inline-flex items-center rounded-xl border border-emerald-300 bg-white overflow-hidden shadow-2xs ${className}`}>
      <select
        aria-label="PDF Language"
        value={pdfLang}
        onChange={(e) => setPdfLang(e.target.value as Language)}
        className="text-xs font-semibold text-emerald-900 bg-emerald-50/70 px-2.5 py-2 border-r border-emerald-200 focus:outline-none cursor-pointer"
      >
        <option value="en">EN</option>
        <option value="hi">हिन्दी</option>
        <option value="mr">मराठी</option>
      </select>
      <button
        type="button"
        onClick={handleDownload}
        disabled={isGenerating}
        className="px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
      >
        <Download className="w-4 h-4 text-emerald-700" />
        <span>
          {isGenerating
            ? t('reports.modal.generating', 'Preparing PDF...')
            : t('reports.table.download', 'Download PDF')}
        </span>
      </button>
    </div>
  );
}
