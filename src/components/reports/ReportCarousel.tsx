"use client";

import React, { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import dynamic from "next/dynamic";
import { useLanguage } from "@/contexts/LanguageContext";

const SimplePDFViewer = dynamic(
    () => import("./SimplePDFViewer").then(mod => mod.SimplePDFViewer),
    { ssr: false }
);

// 特別レポートの日本語タイトル → 英語表示名（ファイル名に日本語を使ったらここに追加）
const REPORT_TITLES_EN: Record<string, string> = {
    "スロッティングフィー": "Slotting Fees",
    "関税解説": "Tariffs Explained",
    "グミ・ポテチ国内市場": "Japan Gummy & Potato Chip Market",
    "スシロー海外展開": "Sushiro Overseas Expansion",
};

function reportNameEn(name: string) {
    return Object.entries(REPORT_TITLES_EN).reduce((n, [ja, en]) => n.replace(ja, en), name);
}

interface ReportItem {
    name: string;
    relativePath: string;
    date: string;
    kind?: "weekly" | "special";
    highlights?: { ja: string[]; en: string[] };
    cover?: string;
}

// 表紙に載せる文字: 週刊は「Vol.19」、スペシャルはテーマ名
function coverLabel(report: ReportItem, lang: string) {
    const vol = report.name.match(/Vol\s?(\d+)/i);
    if (report.kind !== 'special' && vol) {
        return { kicker: "GSF Industry Report", main: `Vol.${parseInt(vol[1], 10)}` };
    }
    const topic = report.name
        .replace(/\d{4}-\d{2}-\d{2}/, "")
        .replace(/^GSF\s+(Special\s+)?Report\s*/i, "")
        .trim();
    return { kicker: "GSF Special Report", main: lang === 'en' ? reportNameEn(topic) : topic };
}

// 月ごとにまとめる（1か月ぶんの表紙が横1列に並び、1枚の絵につながる）。スペシャルは最後に別の段
function groupByMonth(reports: ReportItem[], lang: string) {
    const groups: { key: string; title: string; items: ReportItem[] }[] = [];
    const specials: ReportItem[] = [];
    for (const r of reports) {
        if (r.kind === "special") { specials.push(r); continue; }
        const ym = r.date.slice(0, 7);
        let g = groups.find(x => x.key === ym);
        if (!g) {
            const [y, m] = ym.split("-").map(Number);
            const title = lang === "en"
                ? new Date(y, m - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" })
                : `${y}年${m}月`;
            g = { key: ym, title, items: [] };
            groups.push(g);
        }
        g.items.push(r);
    }
    if (specials.length) groups.push({ key: "special", title: "Special Reports", items: specials });
    return groups;
}

export function ReportCarousel() {
    const [reports, setReports] = useState<ReportItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { lang, t } = useLanguage();

    // Viewer state
    const [selectedPdfUrl, setSelectedPdfUrl] = useState<string | null>(null);
    const [isViewerOpen, setIsViewerOpen] = useState(false);

    useEffect(() => {
        const fetchReports = async () => {
            try {
                const res = await fetch("/api/reports");
                if (!res.ok) throw new Error("Failed to fetch reports");
                const data = await res.json();
                setReports(data);
            } catch (err) {
                console.error(err);
                setError("業界レポートの読み込みに失敗しました。");
            } finally {
                setIsLoading(false);
            }
        };
        fetchReports();
    }, []);

    const openReport = (report: ReportItem) => {
        // Construct the URL to the public static file
        setSelectedPdfUrl(`/reports/${report.relativePath}`);
        setIsViewerOpen(true);
    };

    if (isLoading) {
        return (
            <div className="py-12 flex justify-center items-center text-muted-foreground">
                <div className="animate-pulse flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    <span>{t('reports.loading')}</span>
                </div>
            </div>
        );
    }

    if (error || reports.length === 0) {
        return null; // Don't show the section if no reports or error
    }

    return (
        <div className="mb-16">
            <div className="mb-8">
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Industry Reports</h2>
                <p className="text-muted-foreground mt-2 text-sm md:text-base">
                    {t('reports.subtitle')}
                </p>
            </div>

            {/* 月ごとの段（下にスクロール）。新しい月が上、各段は新しい号が左 */}
            <div className="space-y-10">
                {groupByMonth(reports, lang).map(group => (
                <section key={group.key}>
                    <h3 className="text-lg font-bold tracking-tight mb-4 pb-2 border-b border-border">
                        {group.title}
                    </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
                    {group.items.map((report) => (
                        <div key={report.relativePath}>
                            <button
                                onClick={() => openReport(report)}
                                className="group w-full text-left flex flex-col h-full bg-background rounded-xl overflow-hidden border border-border hover:border-foreground/30 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-ring"
                            >
                                {report.cover ? (() => {
                                    const label = coverLabel(report, lang);
                                    return (
                                        /* 絵の表紙: 1か月ぶん並べると1枚の絵につながる */
                                        <div className="aspect-[3/4] w-full relative overflow-hidden bg-white">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={report.cover}
                                                alt=""
                                                loading="lazy"
                                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                                            />
                                            <div className="absolute inset-x-0 bottom-0 px-3 pb-3 sm:px-5 sm:pb-5 pt-10 bg-gradient-to-t from-white via-white/90 to-transparent">
                                                <p className="text-slate-500 text-[10px] font-semibold tracking-wider uppercase mb-0.5">
                                                    {label.kicker}
                                                </p>
                                                {/* line-clamp(-webkit-box) は Safari で幅を狭く計算して「Vol.19」が「Vol.1」に切れるため使わない */}
                                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                                                    <h3 className={`text-[#C91F26] font-bold leading-tight ${report.kind === 'special' ? 'text-xl break-words' : 'text-2xl shrink-0 whitespace-nowrap'}`}>
                                                        {label.main}
                                                    </h3>
                                                    <span className="text-slate-500 text-xs whitespace-nowrap">{report.date}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })() : (
                                <div className="aspect-[3/4] w-full relative bg-gradient-to-br from-indigo-900 via-slate-800 to-black p-6 flex flex-col justify-between overflow-hidden">
                                    <div className="absolute top-0 right-0 p-4 opacity-10">
                                        <FileText className="w-32 h-32" />
                                    </div>
                                    <div className="relative z-10">
                                        <div className="inline-flex bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs px-3 py-1 rounded-full mb-4">
                                            {report.date}
                                        </div>
                                    </div>
                                    <div className="relative z-10">
                                        <p className="text-white/60 text-xs font-semibold tracking-wider uppercase mb-1">
                                            Global Sales Force
                                        </p>
                                        <h3 className="text-white font-bold text-lg leading-tight line-clamp-3">
                                            {lang === 'en' ? reportNameEn(report.name) : report.name}
                                        </h3>
                                    </div>
                                    {/* Binding styling to look like a book edge */}
                                    <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-black/60 to-transparent border-r border-white/10"></div>
                                </div>
                                )}
                                
                                {/* Info section */}
                                <div className="p-3 sm:p-4 flex-1 flex flex-col bg-card">
                                    <div className="text-xs text-muted-foreground mb-1">
                                        {report.kind === 'special' ? 'Special Report' : 'Weekly Report'}
                                    </div>
                                    <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                        {t('reports.read')}
                                    </div>
                                    {/* この号の主な記事 */}
                                    {report.highlights && (
                                        <ul className="mt-3 pt-3 border-t border-border space-y-1.5">
                                            {(lang === 'en' ? report.highlights.en : report.highlights.ja).map((item, i) => (
                                                <li
                                                    key={i}
                                                    className="text-xs leading-snug text-muted-foreground pl-3 relative line-clamp-2 before:content-['•'] before:absolute before:left-0"
                                                >
                                                    {item}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </button>
                        </div>
                    ))}
                </div>
                </section>
                ))}
            </div>

            <SimplePDFViewer 
                pdfUrl={selectedPdfUrl}
                isOpen={isViewerOpen}
                onClose={() => setIsViewerOpen(false)}
            />
        </div>
    );
}
