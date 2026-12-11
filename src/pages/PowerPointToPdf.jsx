import React from 'react';
import OfficeToPdfTool from '../components/tools/OfficeToPdfTool';

export default function PowerPointToPdf() {
  return (
    <OfficeToPdfTool
      title="PowerPoint to PDF"
      description="Convert PPTX and PPT presentations into shareable PDF files."
      icon="Presentation"
      accent="from-orange-500 to-red-500"
      allowedCategory="powerpoint"
      acceptLabel="PPTX • PPT"
      jobType="powerpoint-to-pdf"
    />
  );
}
