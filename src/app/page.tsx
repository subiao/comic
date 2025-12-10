import { ComicGenerator } from '@/components/ComicGenerator'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            漫画生成器
          </h1>
          <p className="text-lg text-gray-600">
            输入你的故事大纲，AI将自动生成10-15张精美漫画分镜
          </p>
          <p className="text-sm text-gray-500 mt-2">
            基于智谱AI + 火山引擎 | 完全国内服务，无需翻墙
          </p>
        </div>
        <ComicGenerator />
      </div>
    </main>
  )
}


