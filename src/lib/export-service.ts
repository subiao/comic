import jsPDF from 'jspdf'
import type { ComicProject } from '@/types'

/**
 * 加载图片并转换为 base64
 */
async function loadImageAsBase64(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('无法获取canvas上下文'))
          return
        }
        
        ctx.drawImage(img, 0, 0)
        const base64 = canvas.toDataURL('image/jpeg', 0.9)
        resolve(base64)
      } catch (error) {
        reject(error)
      }
    }
    
    img.onerror = () => {
      reject(new Error('图片加载失败'))
    }
    
    // 处理 data URL 和普通 URL
    if (url.startsWith('data:')) {
      img.src = url
    } else {
      img.src = url
    }
  })
}

/**
 * 在 Canvas 上绘制文本（支持中文和自动换行）
 */
function drawTextOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split('')
  let line = ''
  let currentY = y

  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i]
    const metrics = ctx.measureText(testLine)
    
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line, x, currentY)
      line = words[i]
      currentY += lineHeight
    } else {
      line = testLine
    }
  }
  ctx.fillText(line, x, currentY)
  return currentY + lineHeight
}

/**
 * 创建包含中文的 Canvas 页面
 */
async function createCanvasPage(
  title: string,
  content: string,
  imageUrl?: string
): Promise<string> {
  const canvas = document.createElement('canvas')
  const width = 794 // A4 width in pixels at 96 DPI
  const height = 1123 // A4 height in pixels at 96 DPI
  canvas.width = width
  canvas.height = height
  
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建 Canvas 上下文')
  
  // 白色背景
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  
  const margin = 60
  const contentWidth = width - margin * 2
  let currentY = margin
  
  // 绘制标题
  ctx.fillStyle = '#000000'
  ctx.font = 'bold 28px Arial, "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'left'
  currentY = drawTextOnCanvas(ctx, title, margin, currentY + 40, contentWidth, 40)
  currentY += 20
  
  // 如果有图片，绘制图片
  if (imageUrl) {
    try {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = imageUrl
      
      await new Promise((resolve, reject) => {
        img.onload = resolve
        img.onerror = reject
      })
      
      // 计算图片尺寸（保持宽高比）
      const maxImgWidth = contentWidth
      const maxImgHeight = 400
      
      let imgWidth = maxImgWidth
      let imgHeight = (img.height / img.width) * maxImgWidth
      
      if (imgHeight > maxImgHeight) {
        imgHeight = maxImgHeight
        imgWidth = (img.width / img.height) * maxImgHeight
      }
      
      // 居中绘制图片
      const imgX = margin + (contentWidth - imgWidth) / 2
      ctx.drawImage(img, imgX, currentY, imgWidth, imgHeight)
      currentY += imgHeight + 30
    } catch (error) {
      console.warn('图片加载失败:', error)
      // 绘制占位符
      ctx.fillStyle = '#f0f0f0'
      ctx.fillRect(margin, currentY, contentWidth, 300)
      ctx.fillStyle = '#999999'
      ctx.font = '16px Arial'
      ctx.textAlign = 'center'
      ctx.fillText('图片加载失败', width / 2, currentY + 150)
      ctx.textAlign = 'left'
      currentY += 330
    }
  }
  
  // 绘制内容
  ctx.fillStyle = '#333333'
  ctx.font = '16px Arial, "Microsoft YaHei", sans-serif'
  drawTextOnCanvas(ctx, content, margin, currentY, contentWidth, 28)
  
  return canvas.toDataURL('image/jpeg', 0.95)
}

/**
 * 将漫画项目导出为PDF（使用 Canvas 渲染支持中文）
 */
export async function exportComicToPDF(project: ComicProject): Promise<void> {
  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: 'a4'
    })

    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()

    // 标题页 - 使用 Canvas 渲染
    const titleCanvas = document.createElement('canvas')
    titleCanvas.width = 794
    titleCanvas.height = 1123
    const titleCtx = titleCanvas.getContext('2d')
    
    if (titleCtx) {
      // 白色背景
      titleCtx.fillStyle = '#ffffff'
      titleCtx.fillRect(0, 0, titleCanvas.width, titleCanvas.height)
      
      // 标题
      titleCtx.fillStyle = '#000000'
      titleCtx.font = 'bold 48px Arial, "Microsoft YaHei", "SimHei", sans-serif'
      titleCtx.textAlign = 'center'
      titleCtx.fillText(project.title, titleCanvas.width / 2, 300)
      
      // 副标题
      titleCtx.font = '24px Arial, "Microsoft YaHei", "SimHei", sans-serif'
      titleCtx.fillText('AI生成漫画', titleCanvas.width / 2, 380)
      
      // 日期
      titleCtx.font = '18px Arial, "Microsoft YaHei", "SimHei", sans-serif'
      const dateStr = project.createdAt.toLocaleDateString('zh-CN')
      titleCtx.fillText(`创建时间: ${dateStr}`, titleCanvas.width / 2, 440)
      
      const titleImage = titleCanvas.toDataURL('image/jpeg', 0.95)
      pdf.addImage(titleImage, 'JPEG', 0, 0, pageWidth, pageHeight)
    }

    // 为每个分镜创建页面
    for (let i = 0; i < project.panels.length; i++) {
      const panel = project.panels[i]
      pdf.addPage()

      const canvas = document.createElement('canvas')
      canvas.width = 794
      canvas.height = 1123
      const ctx = canvas.getContext('2d')
      
      if (!ctx) continue

      // 白色背景
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      
      const margin = 60
      const contentWidth = canvas.width - margin * 2
      let currentY = margin + 40

      // 绘制分镜标题
      ctx.fillStyle = '#000000'
      ctx.font = 'bold 32px Arial, "Microsoft YaHei", "SimHei", sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(`分镜 ${i + 1}`, margin, currentY)
      currentY += 50

      // 绘制图片
      if (panel.imageUrl) {
        try {
          const img = new Image()
          img.crossOrigin = 'anonymous'
          img.src = panel.imageUrl
          
          await new Promise((resolve, reject) => {
            img.onload = resolve
            img.onerror = reject
            setTimeout(reject, 5000) // 5秒超时
          })
          
          // 计算图片尺寸
          const maxImgWidth = contentWidth
          const maxImgHeight = 450
          
          let imgWidth = maxImgWidth
          let imgHeight = (img.height / img.width) * maxImgWidth
          
          if (imgHeight > maxImgHeight) {
            imgHeight = maxImgHeight
            imgWidth = (img.width / img.height) * maxImgHeight
          }
          
          // 居中绘制
          const imgX = margin + (contentWidth - imgWidth) / 2
          ctx.drawImage(img, imgX, currentY, imgWidth, imgHeight)
          currentY += imgHeight + 30
        } catch (error) {
          console.warn(`分镜 ${i + 1} 图片加载失败:`, error)
          // 绘制占位符
          ctx.fillStyle = '#f5f5f5'
          ctx.fillRect(margin, currentY, contentWidth, 350)
          ctx.strokeStyle = '#cccccc'
          ctx.strokeRect(margin, currentY, contentWidth, 350)
          ctx.fillStyle = '#999999'
          ctx.font = '20px Arial'
          ctx.textAlign = 'center'
          ctx.fillText('图片加载失败', canvas.width / 2, currentY + 175)
          ctx.textAlign = 'left'
          currentY += 380
        }
      }

      // 绘制描述
      ctx.fillStyle = '#1a1a1a'
      ctx.font = 'bold 22px Arial, "Microsoft YaHei", "SimHei", sans-serif'
      ctx.fillText('描述:', margin, currentY)
      currentY += 30

      ctx.fillStyle = '#333333'
      ctx.font = '18px Arial, "Microsoft YaHei", "SimHei", sans-serif'
      currentY = drawTextOnCanvas(ctx, panel.description, margin, currentY, contentWidth, 30)
      currentY += 20

      // 绘制对话
      if (panel.dialogue && panel.dialogue.trim()) {
        ctx.fillStyle = '#1a1a1a'
        ctx.font = 'bold 22px Arial, "Microsoft YaHei", "SimHei", sans-serif'
        ctx.fillText('对话:', margin, currentY)
        currentY += 30

        // 对话框背景
        const dialogueStartY = currentY - 20
        const dialogueText = `"${panel.dialogue}"`
        
        // 先计算文本高度
        const tempY = currentY
        const endY = drawTextOnCanvas(ctx, dialogueText, margin + 20, tempY, contentWidth - 40, 30)
        const dialogueHeight = endY - tempY + 30
        
        // 绘制背景
        ctx.fillStyle = '#e3f2fd'
        ctx.fillRect(margin, dialogueStartY, contentWidth, dialogueHeight)
        ctx.strokeStyle = '#2196f3'
        ctx.lineWidth = 3
        ctx.strokeRect(margin, dialogueStartY, contentWidth, dialogueHeight)
        
        // 绘制文本
        ctx.fillStyle = '#1565c0'
        ctx.font = 'italic 18px Arial, "Microsoft YaHei", "SimHei", sans-serif'
        drawTextOnCanvas(ctx, dialogueText, margin + 20, currentY, contentWidth - 40, 30)
      }

      // 将 Canvas 转为图片添加到 PDF
      const pageImage = canvas.toDataURL('image/jpeg', 0.95)
      pdf.addImage(pageImage, 'JPEG', 0, 0, pageWidth, pageHeight)
    }

    // 生成安全的文件名
    const safeTitle = project.title
      .replace(/[<>:"/\\|?*]/g, '') // 移除Windows不允许的字符
      .replace(/\s+/g, '_') // 空格替换为下划线
      .substring(0, 50) || 'comic' // 限制长度，如果为空则使用默认名
    
    const timestamp = new Date().getTime()
    const fileName = `${safeTitle}_${timestamp}.pdf`
    
    console.log('保存PDF文件:', fileName)
    pdf.save(fileName)

  } catch (error) {
    console.error('导出PDF失败:', error)
    throw new Error('导出PDF失败，请稍后重试')
  }
}

/**
 * 将漫画导出为图片序列（ZIP文件）
 */
export async function exportComicToImages(project: ComicProject): Promise<void> {
  // TODO: 实现图片序列导出功能
  // 这里可以创建一个ZIP文件包含所有分镜图片
  alert('图片序列导出功能即将上线！')
}

/**
 * 生成漫画的预览图片
 */
export async function generateComicPreview(project: ComicProject): Promise<string> {
  // TODO: 生成整个漫画的预览缩略图
  // 这里可以创建一个canvas，排列所有分镜图片
  return ''
}


