import React from 'react';
import OfficeToPdfTool from '../components/tools/OfficeToPdfTool';

export default function WordToPdf() {
  return (
    <OfficeToPdfTool
      title="Word to PDF"
      description="Convert DOCX and DOC documents into crisp PDF files."
      icon="FileText"
      accent="from-sky-500 to-blue-600"
      allowedCategory="word"
      acceptLabel="DOCX • DOC"
      jobType="word-to-pdf"
    />
  );
}
