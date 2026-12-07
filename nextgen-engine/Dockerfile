FROM python:3.11-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    STATIQ_DATA_PROVENANCE=synthetic_research_prototype

COPY nextgen-engine/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    && groupadd --gid 10001 statiq \
    && useradd --uid 10001 --gid statiq --no-create-home --shell /usr/sbin/nologin statiq

WORKDIR /app/nextgen-engine
COPY --chown=10001:10001 nextgen-engine/main.py ./main.py
COPY --chown=10001:10001 nextgen-engine/live_recommendations.py ./live_recommendations.py
COPY --chown=10001:10001 nextgen-engine/intelligence/ ./intelligence/
COPY --chown=10001:10001 research/algorithms/__init__.py /app/research/algorithms/__init__.py
COPY --chown=10001:10001 research/algorithms/gap_detection.py /app/research/algorithms/gap_detection.py
COPY --chown=10001:10001 research/data/learners.csv /app/research/data/learners.csv
COPY --chown=10001:10001 research/data/competencies.csv /app/research/data/competencies.csv
COPY --chown=10001:10001 research/data/assessments.csv /app/research/data/assessments.csv
COPY --chown=10001:10001 research/data/role_competencies.csv /app/research/data/role_competencies.csv
COPY --chown=10001:10001 research/data/gap_results.csv /app/research/data/gap_results.csv
COPY --chown=10001:10001 research/data/courses.csv /app/research/data/courses.csv
COPY --chown=10001:10001 research/data/recommendation_results.csv /app/research/data/recommendation_results.csv
RUN python -c "from pathlib import Path; names=['learners.csv','competencies.csv','assessments.csv','role_competencies.csv','gap_results.csv','courses.csv','recommendation_results.csv']; root=Path('/app/research/data'); missing=[name for name in names if not (root/name).is_file()]; assert not missing, f'Missing runtime data files: {missing}'; assert Path('/app/research/algorithms/gap_detection.py').is_file(), 'Missing original live gap algorithm'" \
    && chown -R 10001:10001 /app/research

USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:' + __import__('os').environ.get('PORT', '8000') + '/health', timeout=2)"
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
