import {Link, useNavigate, useParams} from "react-router";
import {useEffect, useState} from "react";
import {usePuterStore} from "~/lib/puter";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/Details";

export const meta = () => ([
    { title: 'Resumind | Review ' },
    { name: 'description', content: 'Detailed overview of your resume' },
])

const Resume = () => {
    const { auth, isLoading, puterReady, fs, kv } = usePuterStore();
    const { id } = useParams();
    const [imageUrl, setImageUrl] = useState('');
    const [resumeUrl, setResumeUrl] = useState('');
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [loadError, setLoadError] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        if (puterReady && !isLoading && !auth.isAuthenticated) {
            navigate(`/auth?next=/resume/${id}`);
        }
    }, [puterReady, isLoading, auth.isAuthenticated, id, navigate])

    useEffect(() => {
        if (!puterReady || !auth.isAuthenticated || !id) return;

        let active = true;
        const urls: string[] = [];

        const loadResume = async () => {
            try {
                const resume = await kv.get(`resume:${id}`);

                if (!resume) {
                    if (active) {
                        setLoadError('This resume could not be found. It may have been deleted or the analysis did not finish.');
                    }
                    return;
                }

                const data = JSON.parse(resume);
                const parsedFeedback = typeof data.feedback === 'string'
                    ? JSON.parse(data.feedback)
                    : data.feedback;

                if (!parsedFeedback || typeof parsedFeedback !== 'object' || typeof parsedFeedback.overallScore !== 'number') {
                    if (active) {
                        setLoadError('No analysis feedback is saved for this resume. Please upload and analyze it again.');
                    }
                    return;
                }

                if (active) setFeedback(parsedFeedback);

                // Previews are optional; load them separately so a missing file can't block the feedback.
                if (data.resumePath) {
                    try {
                        const resumeBlob = await fs.read(data.resumePath);
                        if (resumeBlob && active) {
                            const pdfBlob = new Blob([resumeBlob], { type: 'application/pdf' });
                            const pdfUrl = URL.createObjectURL(pdfBlob);
                            urls.push(pdfUrl);
                            setResumeUrl(pdfUrl);
                        }
                    } catch (err) {
                        console.error('Failed to load PDF preview', err);
                    }
                }

                if (data.imagePath) {
                    try {
                        const imageBlob = await fs.read(data.imagePath);
                        if (imageBlob && active) {
                            const imgUrl = URL.createObjectURL(imageBlob);
                            urls.push(imgUrl);
                            setImageUrl(imgUrl);
                        }
                    } catch (err) {
                        console.error('Failed to load image preview', err);
                    }
                }
            } catch (err) {
                console.error('Failed to load resume', err);
                if (active) setLoadError('Failed to load this resume. Please try again.');
            }
        }

        loadResume();

        return () => {
            active = false;
            urls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [id, puterReady, auth.isAuthenticated, fs, kv]);

    return (
        <main className="!pt-0">
            <nav className="resume-nav">
                <Link to="/" className="back-button">
                    <img src="/icons/back.svg" alt="logo" className="w-2.5 h-2.5" />
                    <span className="text-gray-800 text-sm font-semibold">Back to Homepage</span>
                </Link>
            </nav>
            <div className="flex flex-row w-full max-lg:flex-col-reverse">
                <section className="feedback-section bg-[url('/images/bg-small.svg')] bg-cover h-[100vh] sticky top-0 items-center justify-center">
                    {imageUrl && resumeUrl && (
                        <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-w-xl:h-fit w-fit">
                            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                                <img
                                    src={imageUrl}
                                    className="w-full h-full object-contain rounded-2xl"
                                    title="resume"
                                />
                            </a>
                        </div>
                    )}
                </section>
                <section className="feedback-section">
                    <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
                    {loadError ? (
                        <div className="flex flex-col gap-4 items-start text-gray-600">
                            <p>{loadError}</p>
                            <Link to="/upload" className="primary-button w-fit">Upload Resume</Link>
                        </div>
                    ) : feedback ? (
                        <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
                            <Summary feedback={feedback} />
                            <ATS score={feedback.ATS?.score || 0} suggestions={feedback.ATS?.tips || []} />
                            <Details feedback={feedback} />
                        </div>
                    ) : (
                        <img src="/images/resume-scan-2.gif" className="w-full" />
                    )}
                </section>
            </div>
        </main>
    )
}
export default Resume
