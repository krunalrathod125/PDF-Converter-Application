import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const JobContext = createContext(null);

export function JobProvider({ children }) {
  const [jobs, setJobs] = useState({});
  const [capabilities, setCapabilities] = useState({
    libreOffice: { available: false, path: null },
    ghostscript: { available: false, path: null },
  });

  useEffect(() => {
    window.electronAPI?.checkCapabilities?.().then((caps) => {
      if (caps) setCapabilities(caps);
    });

    const unsubscribe = window.electronAPI?.onJobProgress?.((event) => {
      setJobs((prev) => ({
        ...prev,
        [event.jobId]: {
          ...(prev[event.jobId] || {}),
          ...event,
          updatedAt: Date.now(),
        },
      }));
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const runJob = useCallback(async (jobType, payload = {}) => {
    const jobId = payload.jobId || crypto.randomUUID();
    setJobs((prev) => ({
      ...prev,
      [jobId]: {
        jobId,
        jobType,
        status: 'waiting',
        progress: null,
        message: 'Queued for processing...',
        updatedAt: Date.now(),
      },
    }));

    const result = await window.electronAPI.runPdfJob(jobType, { ...payload, jobId });
    setJobs((prev) => ({
      ...prev,
      [jobId]: {
        ...(prev[jobId] || {}),
        status: result.ok ? 'completed' : result.cancelled ? 'cancelled' : 'failed',
        progress: result.ok ? 100 : null,
        message: result.ok ? 'Conversion completed successfully.' : result.error || 'Operation failed.',
        result,
        updatedAt: Date.now(),
      },
    }));

    return { jobId, ...result };
  }, []);

  const cancelJob = useCallback(async (jobId) => {
    if (!jobId) return;
    await window.electronAPI?.cancelJob?.(jobId);
  }, []);

  const clearJob = useCallback((jobId) => {
    setJobs((prev) => {
      const next = { ...prev };
      delete next[jobId];
      return next;
    });
  }, []);

  const activeCount = Object.values(jobs).filter(
    (j) => j.status === 'waiting' || j.status === 'processing'
  ).length;

  return (
    <JobContext.Provider
      value={{ jobs, activeCount, capabilities, runJob, cancelJob, clearJob }}
    >
      {children}
    </JobContext.Provider>
  );
}

export function useJobs() {
  const ctx = useContext(JobContext);
  if (!ctx) throw new Error('useJobs must be used within JobProvider');
  return ctx;
}
