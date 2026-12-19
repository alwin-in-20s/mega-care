from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from src import config

engine = create_engine(
    URL.create(
        drivername="postgresql+psycopg2",
        username=config.DB_USER,
        password=config.DB_PASSWORD,
        host=config.DB_HOST,
        port=config.DB_PORT,
        database=config.DB_NAME,
        query={"sslmode": config.DB_SSLMODE} if config.DB_SSLMODE else {},
    ),
    pool_pre_ping=True,   # recovers connections dropped when Render restarts or idles the DB
    pool_recycle=1800,
)