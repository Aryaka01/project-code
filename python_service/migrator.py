from sqlalchemy import create_engine, text
import os
import re


def extract_table_name(sql):
    """
    Extract table name from PostgreSQL CREATE TABLE script.

    Example:
    CREATE TABLE public.users (
    -> users
    """

    match = re.search(
        r'create\s+table\s+([^\s(]+)',
        sql,
        re.IGNORECASE
    )

    if not match:
        raise ValueError(
            "Could not detect PostgreSQL table name"
        )

    table_name = match.group(1).replace('"', '')

    if "." in table_name:
        table_name = table_name.split(".")[-1]

    return table_name


def run_migration(
    ssms_url,
    pg_url,
    ssms_script,
    pg_script,
    mappings,
    migrated_value,
    flag_column
    # conflict_column
):
    src = create_engine(ssms_url)
    dest = create_engine(pg_url)

    source_table = extract_table_name(ssms_script)

    target_table = extract_table_name(pg_script)

    with src.connect() as s, dest.connect() as d:

        if not flag_column or not flag_column.strip():
            raise ValueError(
                "Flag column name is required"
            )

        # Add flag column if not exists
        d.execute(
            text(
                f'ALTER TABLE public."{target_table}" '
                f'ADD COLUMN IF NOT EXISTS "{flag_column}" INTEGER'
            )
        )
        d.commit()

        # Set default 0 where null
        d.execute(
            text(
                f'UPDATE public."{target_table}" '
                f'SET "{flag_column}" = 0 '
                f'WHERE "{flag_column}" IS NULL'
            )
        )
        d.commit()

        # Read source rows
        rows = s.execute(
            text(
                f"SELECT TOP 10 * FROM {source_table}"
            )
        ).fetchall()

        for row in rows:
            row_dict = row._asdict()
            data = {}

            for m in mappings:
                target = m.get(
                    "target", ""
                ).strip()

                source = m.get(
                    "source", ""
                ).strip()

                source = source.replace(
                    "[", ""
                ).replace(
                    "]", ""
                )

                if (
                    not target
                    or target.lower() == "n/a"
                ):
                    continue

                if source.upper() == "N/A":
                    data[target] = None
                else:
                    data[target] = row_dict.get(
                        source
                    )

            data[flag_column] = int(
                migrated_value
            )

            if not data:
                continue

            cols = ", ".join(
                f'"{k}"'
                for k in data.keys()
            )

            vals = ", ".join(
                f":{k}"
                for k in data.keys()
            )

            query = text(
                f'INSERT INTO public."{target_table}" '
                f'({cols}) VALUES ({vals})'
            )

            try:
                d.execute(query, data)

            except Exception as e:
                print(
                    "Insert error:",
                    str(e)
                )
                raise e

        d.commit()

    return True


def get_sample_data():
    try:
        engine = create_engine(
            os.getenv("SSMS_CONN_STR")
        )

        samples = {}

        with engine.connect() as conn:

            result = conn.execute(
                text(
                    "SELECT TOP 5 * FROM MASTER_USERS"
                )
            ).fetchall()

            for row in result:
                row_dict = row._asdict()

                for k, v in row_dict.items():

                    if v is not None:
                        samples[
                            k.lower()
                        ] = str(v)

        return samples

    except:
        return {}