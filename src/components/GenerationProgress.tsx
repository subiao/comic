'use client'

import { Loader2, Image as ImageIcon } from 'lucide-react'

type ComicPanel = {
  id: string
  description: string
  dialogue: string
  imageUrl?: string
  isGenerating?: boolean
}

interface GenerationProgressProps {
  isGenerating: boolean
  panels: ComicPanel[]
}

export function GenerationProgress({ isGenerating, panels }: GenerationProgressProps) {
  const completedPanels = panels.filter(panel => !panel.isGenerating).length
  const totalPanels = panels.length
  const progress = totalPanels > 0 ? (completedPanels / totalPanels) * 100 : 0

  return (
    <div className="card">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-semibold mb-2">AI正在生成漫画</h2>
        <p className="text-gray-600">
          请稍等片刻，AI正在分析故事并生成精美日漫图片...
        </p>
      </div>

      {/* 进度条 */}
      <div className="mb-6">
        <div className="flex justify-between text-sm text-gray-600 mb-2">
          <span>生成进度</span>
          <span>{completedPanels}/{totalPanels} 个分镜</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* 分镜预览 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {panels.map((panel, index) => (
          <div
            key={panel.id}
            className="aspect-square bg-gray-100 rounded-lg flex flex-col items-center justify-center relative overflow-hidden"
          >
            {panel.isGenerating ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                <span className="text-xs text-gray-500">生成中</span>
              </div>
            ) : panel.imageUrl ? (
              <div className="w-full h-full">
                <img
                  src={panel.imageUrl}
                  alt={`分镜 ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs p-1">
                  {index + 1}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-gray-400">
                <ImageIcon className="w-8 h-8" />
                <span className="text-xs">等待中</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {isGenerating && (
        <div className="mt-6 text-center">
          <div className="inline-flex items-center gap-2 text-blue-600">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">正在生成第 {completedPanels + 1} 个分镜...</span>
          </div>
        </div>
      )}
    </div>
  )
}


