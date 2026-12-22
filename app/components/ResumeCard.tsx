import {Link} from "react-router";
import ScoreCircle from "~/components/ScoreCircle";
import {useEffect, useState} from "react";
import {usePuterStore} from "~/lib/puter";
import {cn} from "~/lib/utils";

interface ResumeCardProps {
    resume: Resume;
    selectionMode?: boolean;
    selected?: boolean;
    onToggleSelect?: (id: string) => void;
}

const ResumeCard = ({
    resume: { id, companyName, jobTitle, feedback, imagePath },
    selectionMode = false,
    selected = false,
    onToggleSelect,
}: ResumeCardProps) => {
    const { fs } = usePuterStore();
    const [resumeUrl, setResumeUrl] = useState('');

    useEffect(() => {
        let active = true;
        let url = '';

        const loadResume = async () => {
            try {
                const blob = await fs.read(imagePath);
                if (!blob || !active) return;
                url = URL.createObjectURL(blob);
                setResumeUrl(url);
            } catch (err) {
                console.error('Failed to load resume preview', err);
            }
        }

        loadResume();

        return () => {
            active = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [imagePath, fs]);

    const cardContent = (
        <>
            <div className="resume-card-header">
                <div className="flex flex-row gap-3 items-center">
                    {selectionMode && (
                        <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => onToggleSelect?.(id)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Select ${companyName || jobTitle || 'resume'}`}
                            className="size-5 cursor-pointer accent-[#606beb]"
                        />
                    )}
                    <div className="flex flex-col gap-2">
                        {companyName && <h2 className="!text-black font-bold break-words">{companyName}</h2>}
                        {jobTitle && <h3 className="text-lg break-words text-gray-500">{jobTitle}</h3>}
                        {!companyName && !jobTitle && <h2 className="!text-black font-bold">Resume</h2>}
                    </div>
                </div>
                <div className="flex-shrink-0">
                    <ScoreCircle score={feedback?.overallScore ?? 0} />
                </div>
            </div>
            {resumeUrl && (
                <div className="gradient-border animate-in fade-in duration-1000">
                    <div className="w-full h-full">
                        <img
                            src={resumeUrl}
                            alt="resume"
                            className="w-full h-[350px] max-sm:h-[200px] object-cover object-top"
                        />
                    </div>
                </div>
            )}
        </>
    );

    if (selectionMode) {
        return (
            <div
                onClick={() => onToggleSelect?.(id)}
                className={cn(
                    'resume-card animate-in fade-in duration-1000 cursor-pointer',
                    selected && 'ring-2 ring-[#606beb]'
                )}
            >
                {cardContent}
            </div>
        );
    }

    return (
        <Link to={`/resume/${id}`} className="resume-card animate-in fade-in duration-1000">
            {cardContent}
        </Link>
    )
}
export default ResumeCard
