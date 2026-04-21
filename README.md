# Web KOL Papers - PDF Viewer with Interactive Hotspots

Una aplicación web Flask para visualizar PDFs con funcionalidad de hotspots interactivos.

## Características

- **Visualización de PDF**: Usa PDF.js para renderizar PDFs en el navegador
- **Hotspots Interactivos**: Crea áreas clicables sobre el PDF que muestran figuras ampliadas
- **Modo Edición**: Interfaz intuitiva para crear y editar hotspots
- **Sistema de Autenticación**: Login seguro con Flask-Login
- **Análisis de Uso**: Tracking de interacciones del usuario
- **Responsive Design**: Controles laterales que aparecen al acercar el cursor

## Tecnologías

- **Backend**: Flask, SQLAlchemy, Flask-Login
- **Frontend**: HTML5, CSS3, JavaScript (PDF.js)
- **Base de Datos**: SQLite
- **Autenticación**: Flask-Bcrypt

## Instalación

1. Clona el repositorio:
```bash
git clone https://github.com/tu-usuario/web-kol-papers.git
cd web-kol-papers
```

2. Crea un entorno virtual:
```bash
python -m venv .venv
# En Windows:
.venv\Scripts\activate
# En Linux/Mac:
source .venv/bin/activate
```

3. Instala las dependencias:
```bash
pip install -r requirements.txt
```

4. Configura las variables de entorno (opcional):
```bash
cp .env.example .env
# Edita .env con tus configuraciones
```

5. Inicializa la base de datos:
```bash
python migrate_db.py
```

6. Ejecuta la aplicación:
```bash
python run.py
```

## Uso

1. Accede a `http://localhost:5000`
2. Inicia sesión con las credenciales por defecto (admin/admin)
3. Sube un PDF o usa el ejemplo incluido
4. Activa el modo edición (botón ✏️ en la barra lateral)
5. Crea hotspots arrastrándolos sobre las figuras
6. Guarda los cambios
7. Haz clic en los hotspots para ver las figuras ampliadas

## Estructura del Proyecto

```
web-kol-papers/
├── app/
│   ├── static/
│   │   ├── css/
│   │   └── js/
│   ├── templates/
│   ├── __init__.py
│   ├── auth.py
│   ├── config.py
│   ├── main.py
│   ├── models.py
│   ├── tracking.py
│   └── utils.py
├── papers/              # PDFs de ejemplo
├── static/              # Archivos estáticos adicionales
├── .env.example
├── .gitignore
├── migrate_db.py
├── requirements.txt
├── run.py
└── README.md
```

## Funcionalidades Avanzadas

- **Coordenadas Relativas**: Los hotspots mantienen su posición incluso al hacer zoom
- **Tracking de Eventos**: Registra todas las interacciones del usuario
- **Dashboard de Métricas**: Visualiza estadísticas de uso
- **Controles Laterales**: Navegación y zoom aparecen al acercar el cursor
- **Modal de Figuras**: Zoom adicional sobre las figuras seleccionadas

## Contribuir

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/nueva-funcionalidad`)
3. Commit tus cambios (`git commit -am 'Añade nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Abre un Pull Request

## Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.