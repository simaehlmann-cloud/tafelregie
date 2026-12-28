# Erzeugt die Test-PDFs mit erfundenen Inhalten (reportlab, pypdf, Pillow)
from reportlab.pdfgen import canvas
from pypdf import PdfReader, PdfWriter
from PIL import Image, ImageDraw
import io
import os; o=os.path.dirname(os.path.abspath(__file__))+'/'
c=canvas.Canvas(o+'drei-seiten.pdf',pagesize=(595,842)); c.setTitle('Klassenarbeit Mia Geheim'); c.setAuthor('Mia Geheim')
for p in range(3):
    c.setFont('Helvetica',24); c.drawString(60,760,f'Seite {p+1}: Gleichungen'); c.setFont('Times-Roman',20)
    for i in range(8): c.drawString(60,700-i*50,f'{i+1}) 3x + {i+p} = 15')
    c.setFont('Symbol',20); c.drawString(60,250,'abg'); t=c.beginText(60,100); t.setTextRenderMode(3); t.textLine('Unsichtbar Mia Geheim'); c.drawText(t); c.showPage()
c.save()
w=PdfWriter(clone_from=o+'drei-seiten.pdf'); w.encrypt('geheim',algorithm='RC4-128'); w.write(o+'gesperrt.pdf')
im=Image.new('1',(1240,1754),1); d=ImageDraw.Draw(im); d.rectangle((200,300,1000,700),fill=0); im.save(o+'scan-fax.pdf',resolution=150)
