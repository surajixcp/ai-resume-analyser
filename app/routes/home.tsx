import type { Route } from "./+types/home";
import Navbar from "~/components/Navbar";
import ResumeCard from "~/components/ResumeCard";
import {usePuterStore} from "~/lib/puter";
import {Link, useNavigate} from "react-router";
import {useEffect, useState} from "react";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Resumind" },
    { name: "description", content: "Smart feedback for your dream job!" },
  ];
}

export default function Home() {
  const { auth, isLoading, puterReady, fs, kv } = usePuterStore();
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (puterReady && !isLoading && !auth.isAuthenticated) {
      navigate('/auth?next=/');
    }
  }, [puterReady, isLoading, auth.isAuthenticated, navigate]);

  useEffect(() => {
    if (!puterReady || !auth.isAuthenticated) return;

    const loadResumes = async () => {
      setLoadingResumes(true);

      try {
        const resumes = (await kv.list('resume:*', true)) as KVItem[];

        const parsedResumes = (resumes || []).flatMap((resume) => {
          try {
            return [JSON.parse(resume.value) as Resume];
          } catch {
            return [];
          }
        });

        setResumes(parsedResumes);
      } catch (err) {
        console.error('Failed to load resumes', err);
        setResumes([]);
      } finally {
        setLoadingResumes(false);
      }
    }

    loadResumes()
  }, [puterReady, auth.isAuthenticated, kv]);

  const toggleSelectionMode = () => {
    setSelectionMode((prev) => !prev);
    setSelectedIds([]);
    setDeleteError('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.length === resumes.length ? [] : resumes.map((resume) => resume.id)
    );
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0 || isDeleting) return;

    const confirmed = window.confirm(
      `Delete ${selectedIds.length} resume${selectedIds.length > 1 ? 's' : ''}? This will permanently remove the analysis and uploaded files.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    setDeleteError('');

    try {
      const selectedResumes = resumes.filter((resume) => selectedIds.includes(resume.id));

      const results = await Promise.allSettled(
        selectedResumes.map(async (resume) => {
          const deleted = await kv.delete(`resume:${resume.id}`);
          if (deleted === false) throw new Error('Failed to delete resume record');

          await Promise.allSettled([
            resume.resumePath ? fs.delete(resume.resumePath) : Promise.resolve(),
            resume.imagePath ? fs.delete(resume.imagePath) : Promise.resolve(),
          ]);
        })
      );

      const deletedIds = new Set<string>();
      const failures: string[] = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          deletedIds.add(selectedResumes[index].id);
        } else {
          const reason = result.reason;
          failures.push(
            reason && typeof reason === 'object' && 'message' in reason
              ? String((reason as { message: unknown }).message)
              : String(reason)
          );
        }
      });

      if (failures.length > 0) {
        console.error('Some resumes could not be deleted', results);
        setDeleteError(`Some resumes could not be deleted: ${failures[0]}`);
      }

      setResumes((prev) => prev.filter((resume) => !deletedIds.has(resume.id)));
      setSelectedIds((prev) => prev.filter((id) => !deletedIds.has(id)));
      if (deletedIds.size === selectedResumes.length) setSelectionMode(false);
    } catch (err) {
      console.error('Failed to delete resumes', err);
      setDeleteError('Failed to delete selected resumes. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return <main className="bg-[url('/images/bg-main.svg')] bg-cover">
    <Navbar />

    <section className="main-section">
      <div className="page-heading py-16">
        <h1>Track Your Applications & Resume Ratings</h1>
        {!loadingResumes && resumes?.length === 0 ? (
            <h2>No resumes found. Upload your first resume to get feedback.</h2>
        ): (
          <h2>Review your submissions and check AI-powered feedback.</h2>
        )}
      </div>
      {loadingResumes && (
          <div className="flex flex-col items-center justify-center">
            <img src="/images/resume-scan-2.gif" className="w-[200px]" />
          </div>
      )}

      {!loadingResumes && resumes.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-end gap-3 w-full max-w-[1850px]">
            <button
              type="button"
              onClick={toggleSelectionMode}
              className="primary-button w-fit cursor-pointer"
            >
              {selectionMode ? 'Cancel Selection' : 'Manage Resumes'}
            </button>
          </div>

          {selectionMode && (
            <div className="flex flex-wrap items-center justify-between gap-4 w-full max-w-[1850px] bg-white rounded-2xl px-6 py-4 shadow-sm">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-sm font-semibold text-[#606beb] cursor-pointer"
                >
                  {selectedIds.length === resumes.length ? 'Deselect All' : 'Select All'}
                </button>
                <span className="text-sm text-gray-500">{selectedIds.length} selected</span>
              </div>
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={selectedIds.length === 0 || isDeleting}
                className="rounded-full bg-red-500 text-white px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeleting ? 'Deleting...' : `Delete Selected (${selectedIds.length})`}
              </button>
            </div>
          )}

          {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}

          <div className="resumes-section">
            {resumes.map((resume) => (
                <ResumeCard
                  key={resume.id}
                  resume={resume}
                  selectionMode={selectionMode}
                  selected={selectedIds.includes(resume.id)}
                  onToggleSelect={toggleSelect}
                />
            ))}
          </div>
        </>
      )}

      {!loadingResumes && resumes?.length === 0 && (
          <div className="flex flex-col items-center justify-center mt-10 gap-4">
            <Link to="/upload" className="primary-button w-fit text-xl font-semibold">
              Upload Resume
            </Link>
          </div>
      )}
    </section>
  </main>
}
