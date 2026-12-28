/** Monta e baixa o PDF do resumo, a partir do markdown (já revisado pela pessoa). */
export async function downloadSummaryPdf(resumo: string, patientName: string) {
  const { default: jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const { sanitizeFileName } = await import("@/lib/utils/security");

  const doc = new jsPDF() as any;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - (margin * 2);
  let yPosition = margin;

  const addText = (text: string, fontSize: number, isBold: boolean, color: number[] = [0, 0, 0]) => {
    doc.setFontSize(fontSize);
    doc.setFont(undefined, isBold ? 'bold' : 'normal');
    doc.setTextColor(...color);

    const lines = doc.splitTextToSize(text, contentWidth);

    lines.forEach((line: string, index: number) => {
      if (yPosition > 270) {
        doc.addPage();
        yPosition = margin;
      }
      doc.text(line, margin, yPosition);
      yPosition += fontSize * 0.4;
    });

    doc.setTextColor(0, 0, 0);
    doc.setFont(undefined, 'normal');
  };

  const lines = resumo.split('\n');
  let inTable = false;
  let tableData: string[][] = [];
  let tableHeaders: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (!line) {
      yPosition += 3;
      continue;
    }

    if (line.startsWith('|') && !inTable) {
      inTable = true;
      tableHeaders = line.split('|').map(c => c.trim()).filter(c => c && c !== '---' && !c.includes(':---'));
      continue;
    }

    if (line.includes('|') && line.includes(':---')) {
      continue;
    }

    if (inTable && line.startsWith('|')) {
      const cells = line.split('|').map(c => c.trim().replace(/\*\*/g, '')).filter(c => c);
      if (cells.length > 0) {
        tableData.push(cells);
      }
      continue;
    }

    if (inTable && !line.startsWith('|')) {
      if (tableData.length > 0) {
        autoTable(doc, {
          startY: yPosition,
          head: tableHeaders.length > 0 ? [tableHeaders] : undefined,
          body: tableData,
          theme: 'grid',
          styles: {
            fontSize: 9,
            cellPadding: 3,
            textColor: [0, 0, 0],
          },
          headStyles: {
            fillColor: [139, 92, 246],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
          },
          alternateRowStyles: {
            fillColor: [245, 245, 245],
          },
          margin: { left: margin, right: margin },
        });
        yPosition = doc.lastAutoTable.finalY + 5;
      }
      inTable = false;
      tableData = [];
      tableHeaders = [];
    }

    if (line.startsWith('## ')) {
      if (yPosition > 250) {
        doc.addPage();
        yPosition = margin;
      }
      const text = line.replace(/^## /, '');
      addText(text, 16, true, [139, 92, 246]);
      yPosition += 5;
      continue;
    }

    if (line.startsWith('### ')) {
      if (yPosition > 255) {
        doc.addPage();
        yPosition = margin;
      }
      const text = line.replace(/^### /, '');
      addText(text, 13, true, [167, 139, 250]);
      yPosition += 3;
      continue;
    }

    if (line.startsWith('#### ')) {
      if (yPosition > 260) {
        doc.addPage();
        yPosition = margin;
      }
      const text = line.replace(/^#### /, '').replace(/\*\*/g, '');
      addText(text, 11, true, [50, 50, 50]);
      yPosition += 2;
      continue;
    }

    if (/^\*\*[^*]+\*\*$/.test(line)) {
      if (yPosition > 260) {
        doc.addPage();
        yPosition = margin;
      }
      const text = line.replace(/\*\*/g, '');
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(50, 50, 50);
      doc.text(text, margin, yPosition);
      yPosition += 7;
      doc.setFont(undefined, 'normal');
      doc.setTextColor(0, 0, 0);
      continue;
    }

    if (line === '---') {
      if (yPosition > 265) {
        doc.addPage();
        yPosition = margin;
      }
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, yPosition, pageWidth - margin, yPosition);
      yPosition += 5;
      continue;
    }

    if (line.startsWith('* ') || line.startsWith('- ')) {
      if (yPosition > 260) {
        doc.addPage();
        yPosition = margin;
      }

      const text = line.replace(/^[*-] /, '');

      const segments = text.split(/(\*\*[^*]+\*\*)/g);
      doc.setFontSize(10);
      let xPos = margin + 4;

      doc.text('•', margin, yPosition);

      segments.forEach(segment => {
        if (segment.startsWith('**') && segment.endsWith('**')) {
          const boldText = segment.replace(/\*\*/g, '');
          doc.setFont(undefined, 'bold');
          const lines = doc.splitTextToSize(boldText, contentWidth - 8);
          lines.forEach((line: string, idx: number) => {
            if (idx > 0) {
              yPosition += 5;
              if (yPosition > 270) {
                doc.addPage();
                yPosition = margin;
              }
              xPos = margin + 4;
            }
            doc.text(line, xPos, yPosition);
            xPos += doc.getTextWidth(line);
          });
          doc.setFont(undefined, 'normal');
        } else if (segment) {
          const lines = doc.splitTextToSize(segment, contentWidth - 8);
          lines.forEach((line: string, idx: number) => {
            if (idx > 0) {
              yPosition += 5;
              if (yPosition > 270) {
                doc.addPage();
                yPosition = margin;
              }
              xPos = margin + 4;
            }
            doc.text(line, xPos, yPosition);
            xPos += doc.getTextWidth(line);
          });
        }
      });

      yPosition += 6;
      continue;
    }

    if (yPosition > 260) {
      doc.addPage();
      yPosition = margin;
    }

    doc.setFontSize(10);
    const segments = line.split(/(\*\*[^*]+\*\*)/g);
    let xPos = margin;

    segments.forEach(segment => {
      if (segment.startsWith('**') && segment.endsWith('**')) {
        const boldText = segment.replace(/\*\*/g, '');
        doc.setFont(undefined, 'bold');
        const lines = doc.splitTextToSize(boldText, contentWidth);
        lines.forEach((line: string, idx: number) => {
          if (idx > 0) {
            yPosition += 5;
            if (yPosition > 270) {
              doc.addPage();
              yPosition = margin;
            }
            xPos = margin;
          }
          doc.text(line, xPos, yPosition);
          xPos += doc.getTextWidth(line);
        });
        doc.setFont(undefined, 'normal');
      } else if (segment) {
        const lines = doc.splitTextToSize(segment, contentWidth);
        lines.forEach((line: string, idx: number) => {
          if (idx > 0) {
            yPosition += 5;
            if (yPosition > 270) {
              doc.addPage();
              yPosition = margin;
            }
            xPos = margin;
          }
          doc.text(line, xPos, yPosition);
          xPos += doc.getTextWidth(line);
        });
      }
    });

    yPosition += 5;
  }

  if (inTable && tableData.length > 0) {
    autoTable(doc, {
      startY: yPosition,
      head: tableHeaders.length > 0 ? [tableHeaders] : undefined,
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 9,
        cellPadding: 3,
      },
      headStyles: {
        fillColor: [139, 92, 246],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      margin: { left: margin, right: margin },
    });
  }

  const sanitizedName = sanitizeFileName(patientName);
  const fileName = `resumo_${sanitizedName}_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}
