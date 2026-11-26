"use client";

import React, { useState, useEffect, useRef } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { X, Loader2, ZoomIn, ZoomOut } from "lucide-react";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { useLanguage } from "@/contexts/LanguageContext";

// Set up the worker for react-pdf
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface SimplePDFViewerProps {
    pdfUrl: string | null;
    isOpen: boolean;
    onClose: () => void;
}

// 全ページを縦に並べ、下にスクロールすると2ページ目・3ページ目が見える（矢印でめくる方式はやめた）
export function SimplePDFViewer({ pdfUrl, isOpen, onClose }: SimplePDFViewerProps) {
    const [numPages, setNumPages] = useState<number>(0);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [scale, setScale] = useState<number>(1.0);
    const [baseWidth, setBaseWidth] = useState<number>(800);
    const scrollRef = useRef<HTMLDivElement>(null);
    const { t } = useLanguage();

    // ページの幅は画面に合わせる（最大 900px）。余白と縦スクロールバーの分を引いて、横にはみ出さないようにする
    useEffect(() => {
        const update = () => {
            const w = window.innerWidth;
            setBaseWidth(Math.min(w - (w < 768 ? 48 : 88), 900));
        };
        update();
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
    }, []);

    // 開いている間は背景のスクロールを止め、Esc で閉じられるようにする
    // （閉じるとスクロール枠ごと消えるので、次に開くと必ず1ページ目から）
    useEffect(() => {
        if (!isOpen) {
            document.body.style.overflow = "auto";
            return;
        }
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isOpen, onClose]);

    // いま画面に一番大きく見えているページ番号を表示する
    useEffect(() => {
        const root = scrollRef.current;
        if (!root || numPages === 0) return;
        const observer = new IntersectionObserver(
            entries => {
                const visible = entries
                    .filter(e => e.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
                if (visible) setCurrentPage(Number((visible.target as HTMLElement).dataset.page));
            },
            { root, threshold: [0.25, 0.5, 0.75] }
        );
        root.querySelectorAll("[data-page]").forEach(el => observer.observe(el));
        return () => observer.disconnect();
    }, [numPages, scale]);

    if (!isOpen || !pdfUrl) return null;

    const handleZoomIn = () => setScale(prev => Math.min(prev + 0.2, 3.0));
    const handleZoomOut = () => setScale(prev => Math.max(prev - 0.2, 0.5));

    return (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-sm">
            {/* Toolbar */}
            <div className="flex items-center justify-between p-4 bg-black/50 text-white border-b border-white/10">
                <div className="text-sm font-medium hidden sm:block">
                    {numPages ? `Page ${currentPage} of ${numPages}` : "Loading..."}
                </div>

                <div className="flex items-center gap-2 sm:gap-4 mx-auto sm:mx-0">
                    <button onClick={handleZoomOut} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors" aria-label="Zoom Out">
                        <ZoomOut className="w-5 h-5" />
                    </button>
                    <span className="text-sm w-12 text-center">{Math.round(scale * 100)}%</span>
                    <button onClick={handleZoomIn} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors" aria-label="Zoom In">
                        <ZoomIn className="w-5 h-5" />
                    </button>
                </div>

                <button
                    onClick={onClose}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors absolute sm:relative right-4"
                    aria-label="Close viewer"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {/* Viewer Area: 縦スクロール */}
            <div ref={scrollRef} className="flex-1 overflow-auto p-4 md:p-8">
                <Document
                    file={pdfUrl}
                    onLoadSuccess={({ numPages }) => { setNumPages(numPages); setCurrentPage(1); }}
                    loading={
                        <div className="flex flex-col items-center text-white/50 pt-24">
                            <Loader2 className="w-8 h-8 animate-spin mb-4" />
                            <p>{t('pdf.loading')}</p>
                        </div>
                    }
                    className="flex flex-col items-center gap-6 w-fit mx-auto"
                >
                    {Array.from({ length: numPages }, (_, i) => (
                        <div key={i} data-page={i + 1} className="bg-white shadow-2xl">
                            <Page
                                pageNumber={i + 1}
                                renderTextLayer={false}
                                renderAnnotationLayer={false}
                                width={baseWidth * scale}
                                className="select-none"
                                loading={<div style={{ width: baseWidth * scale, height: baseWidth * scale * 1.414 }} />}
                            />
                        </div>
                    ))}
                </Document>
            </div>
        </div>
    );
}
