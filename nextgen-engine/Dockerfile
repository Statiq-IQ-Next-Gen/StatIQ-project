FROM python:3.11-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY nextgen-engine/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
WORKDIR /app/nextgen-engine
COPY nextgen-engine/main.py ./main.py
COPY nextgen-engine/live_recommendations.py ./live_recommendations.py
COPY research/data/learners.csv /app/research/data/learners.csv
COPY research/data/competencies.csv /app/research/data/competencies.csv
COPY research/data/assessments.csv /app/research/data/assessments.csv
COPY research/data/gap_results.csv /app/research/data/gap_results.csv
COPY research/data/courses.csv /app/research/data/courses.csv
RUN python -c "from pathlib import Path; required=['learners.csv','competencies.csv','assessments.csv','gap_results.csv','courses.csv']; root=Path('/app/research/data'); missing=[name for name in required if not (root/name).is_file()]; assert not missing, f'Missing runtime data files: {missing}'"
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
