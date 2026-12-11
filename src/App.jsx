import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { JobProvider } from './context/JobContext';
import MainLayout from './components/layout/MainLayout';
import AuthGate from './components/auth/AuthGate';

import Dashboard from './pages/Dashboard';
import AllTools from './pages/AllTools';
import ImageToPdf from './pages/ImageToPdf';
import PdfToImage from './pages/PdfToImage';
import WordToPdf from './pages/WordToPdf';
import ExcelToPdf from './pages/ExcelToPdf';
import PowerPointToPdf from './pages/PowerPointToPdf';
import PdfToWord from './pages/PdfToWord';
import MergePdf from './pages/MergePdf';
import SplitPdf from './pages/SplitPdf';
import CompressPdf from './pages/CompressPdf';
import RotatePdf from './pages/RotatePdf';
import WatermarkPdf from './pages/WatermarkPdf';
import ProtectPdf from './pages/ProtectPdf';
import PageNumbers from './pages/PageNumbers';
import EditPages from './pages/EditPages';
import History from './pages/History';
import Settings from './pages/Settings';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <JobProvider>
          <AuthGate>
            <HashRouter>
              <Routes>
                <Route element={<MainLayout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/tools" element={<AllTools />} />
                  <Route path="/tools/image-to-pdf" element={<ImageToPdf />} />
                  <Route path="/tools/pdf-to-image" element={<PdfToImage />} />
                  <Route path="/tools/word-to-pdf" element={<WordToPdf />} />
                  <Route path="/tools/excel-to-pdf" element={<ExcelToPdf />} />
                  <Route path="/tools/powerpoint-to-pdf" element={<PowerPointToPdf />} />
                  <Route path="/tools/pdf-to-word" element={<PdfToWord />} />
                  <Route path="/tools/merge-pdf" element={<MergePdf />} />
                  <Route path="/tools/split-pdf" element={<SplitPdf />} />
                  <Route path="/tools/compress-pdf" element={<CompressPdf />} />
                  <Route path="/tools/rotate-pdf" element={<RotatePdf />} />
                  <Route path="/tools/watermark-pdf" element={<WatermarkPdf />} />
                  <Route path="/tools/protect-pdf" element={<ProtectPdf />} />
                  <Route path="/tools/page-numbers" element={<PageNumbers />} />
                  <Route path="/tools/edit-pages" element={<EditPages />} />
                  <Route path="/history" element={<History />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </HashRouter>
          </AuthGate>
        </JobProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
