from sqlalchemy import create_engine, text
import os

def run_migration(
    ssms_url,
    pg_url,
    mappings,
    migrated_value,
    flag_column
    # conflict_column
):
    src = create_engine(ssms_url)
    dest = create_engine(pg_url)

    with src.connect() as s, dest.connect() as d:

        if not flag_column or not flag_column.strip():
            raise ValueError("Flag column name is required")

        if flag_column:
            d.execute(
                text(f'ALTER TABLE public.users ADD COLUMN IF NOT EXISTS "{flag_column}" INTEGER')
            )
            d.commit()

            d.execute(
                text(f'UPDATE public.users SET "{flag_column}" = 0 WHERE "{flag_column}" IS NULL')
            )
            d.commit()

        rows = s.execute(text("SELECT TOP 10 * FROM MASTER_USERS")).fetchall()

        for row in rows:
            row_dict = row._asdict()
            data = {}

            for m in mappings:
                target = m.get("target", "").strip()
                source = m.get("source", "").strip()

                source = source.replace("[", "").replace("]", "")

                if not target or target == "n/a":
                    continue

                if source == "N/A":
                    data[target] = None
                else:
                    data[target] = row_dict.get(source)
            
            print("rishi1");

            data[flag_column] = int(migrated_value)

            if not data:
                continue

            cols = ", ".join(f'"{k}"' for k in data.keys())
            vals = ", ".join(f":{k}" for k in data)

            query = text(
                f"INSERT INTO public.users ({cols}) VALUES ({vals}) "
                # f"ON CONFLICT ({conflict_column}) DO NOTHING"
            )

            try:
                d.execute(query, data)
            except Exception as e:
                print("Insert error:", str(e))
                raise e

        d.commit()

    return True

def get_sample_data():
    try:
        engine = create_engine(os.getenv("SSMS_CONN_STR"))
        samples = {}

        with engine.connect() as conn:
            result = conn.execute(text("SELECT TOP 5 * FROM MASTER_USERS")).fetchall()

            for row in result:
                row_dict = row._asdict()
                for k, v in row_dict.items():
                    if v is not None:
                        samples[k.lower()] = str(v)

        return samples

    except:
        return {}