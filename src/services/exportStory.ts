import { Story, Chapter } from '../types/story';

export function exportStoryAsTxt(story: Story, chapters: Chapter[], onlyCurrentChapter = false, currentChapter?: Chapter) {
  let content = '';

  if (onlyCurrentChapter && currentChapter) {
    content += `==============================================\n`;
    content += `TÁC PHẨM: ${story.title.toUpperCase()}\n`;
    content += `${currentChapter.title.toUpperCase()}\n`;
    content += `==============================================\n\n`;
    content += currentChapter.content;
  } else {
    content += `==============================================\n`;
    content += `TÁC PHẨM: ${story.title.toUpperCase()}\n`;
    content += `Thể loại: ${story.genre}\n`;
    content += `Văn phong: ${story.tone}\n`;
    content += `Ngày xuất bản: ${new Date().toLocaleDateString('vi-VN')}\n`;
    content += `==============================================\n\n`;

    content += `--- BÁCH KHOA TOÀN THƯ NHÂN VẬT ---\n`;
    story.characters.forEach((c) => {
      content += `* ${c.name} (${c.role}):\n`;
      content += `  - Xưng hô: ${c.pronouns}\n`;
      content += `  - Đặc điểm: ${c.traits}\n`;
      content += `  - Quan hệ: ${c.relationship}\n\n`;
    });

    content += `\n==============================================\n`;
    content += `NỘI DUNG CHÍNH\n`;
    content += `==============================================\n\n`;

    const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);
    sortedChapters.forEach((chap) => {
      content += `\n----------------------------------------------\n`;
      content += `${chap.title}\n`;
      content += `----------------------------------------------\n\n`;
      content += chap.content + '\n\n';
    });
  }

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = onlyCurrentChapter && currentChapter
    ? `${sanitizeFilename(story.title)}_${sanitizeFilename(currentChapter.title)}.txt`
    : `${sanitizeFilename(story.title)}_ToanTap.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportStoryAsDocx(story: Story, chapters: Chapter[]) {
  const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);

  // Xây dựng tài liệu chuẩn Microsoft Word HTML Format
  const htmlContent = `
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>${story.title}</title>
  <style>
    body {
      font-family: 'Times New Roman', 'Lora', serif;
      font-size: 13pt;
      line-height: 1.6;
      color: #1a1a1a;
      margin: 2cm;
    }
    h1 {
      font-size: 24pt;
      text-align: center;
      color: #9d174d;
      margin-bottom: 5px;
    }
    .meta {
      text-align: center;
      font-style: italic;
      color: #666;
      margin-bottom: 30px;
    }
    .chapter-title {
      font-size: 16pt;
      font-weight: bold;
      color: #be185d;
      margin-top: 40px;
      margin-bottom: 15px;
      border-bottom: 1px solid #fbcfe8;
      padding-bottom: 5px;
      page-break-before: always;
    }
    .character-box {
      background: #fdf2f8;
      border-left: 4px solid #ec4899;
      padding: 10px 15px;
      margin-bottom: 25px;
      font-size: 11pt;
    }
    p {
      text-indent: 1.5em;
      margin-bottom: 10px;
      text-align: justify;
    }
    .dialogue {
      text-indent: 0;
      padding-left: 1.5em;
    }
  </style>
</head>
<body>
  <h1>${story.title}</h1>
  <div class="meta">
    <p style="text-indent: 0;">Thể loại: ${story.genre} | Giọng văn: ${story.tone}</p>
    <p style="text-indent: 0;">Xuất bản bởi: Bút Hồng AI - Trợ Lý Viết Truyện</p>
  </div>

  <div class="character-box">
    <h3 style="margin-top:0; color:#9d174d;">Bách Khoa Toàn Thư Nhân Vật & Xưng Hô</h3>
    ${story.characters.map((c) => `
      <p style="text-indent: 0; margin-bottom: 5px;">
        <strong>${c.name}</strong> (${c.role}) - <em>Xưng hô: ${c.pronouns}</em><br/>
        <small>Tính cách: ${c.traits} | Quan hệ: ${c.relationship}</small>
      </p>
    `).join('')}
  </div>

  ${sortedChapters.map((chap) => `
    <div class="chapter">
      <div class="chapter-title">${chap.title}</div>
      ${chap.content.split('\n\n').map((paragraph) => {
        const trimmed = paragraph.trim();
        if (!trimmed) return '';
        if (trimmed.startsWith('-') || trimmed.startsWith('–') || trimmed.startsWith('“')) {
          return `<p class="dialogue">${trimmed}</p>`;
        }
        return `<p>${trimmed}</p>`;
      }).join('')}
    </div>
  `).join('')}
</body>
</html>
  `;

  const blob = new Blob(['\ufeff', htmlContent], {
    type: 'application/msword;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(story.title)}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[/\\?%*:|"<>]/g, '-').trim().slice(0, 50);
}
