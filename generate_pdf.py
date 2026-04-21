from fpdf import FPDF

pdf = FPDF()
pdf.add_page()
pdf.set_font("Arial", size=12)
pdf.cell(200, 10, txt="Paper de Ensayo Clinico - Prueba", ln=True, align='C')
pdf.cell(200, 10, txt="Este es un PDF de ejemplo para el visor KOL.", ln=True)
pdf.cell(200, 10, txt="Contenido del ensayo: Resultados positivos en fase 2.", ln=True)
pdf.cell(200, 10, txt="Detalles: Pacientes tratados con exito.", ln=True)
pdf.output("static/paper.pdf")