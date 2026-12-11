import React from 'react';
import OfficeToPdfTool from '../components/tools/OfficeToPdfTool';

export default function ExcelToPdf() {
  return (
    <OfficeToPdfTool
      title="Excel to PDF"
      description="Convert XLSX and XLS spreadsheets into formatted PDF documents."
      icon="Sheet"
      accent="from-emerald-500 to-teal-600"
      allowedCategory="excel"
      acceptLabel="XLSX • XLS"
      jobType="excel-to-pdf"
    />
  );
}
