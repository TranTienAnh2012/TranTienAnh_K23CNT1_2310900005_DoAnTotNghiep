"""
Script khôi phục toàn bộ CSDL MongoDB (smart_edu_rag) từ file export smart_edu_rag_full.json.

Cách dùng:
  python database/mongodb_smart_edu_rag/import_mongodb.py
  python database/mongodb_smart_edu_rag/import_mongodb.py --drop
  python database/mongodb_smart_edu_rag/import_mongodb.py --uri mongodb://127.0.0.1:27017/ --db smart_edu_rag --drop
"""

import argparse
import os
import sys
from bson import json_util
from pymongo import MongoClient


def main():
    parser = argparse.ArgumentParser(description="Import MongoDB database smart_edu_rag from JSON export.")
    parser.add_argument("--uri", default=os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017/"), help="MongoDB connection URI")
    parser.add_argument("--db", default="smart_edu_rag", help="Target database name (default: smart_edu_rag)")
    parser.add_argument("--file", default=os.path.join(os.path.dirname(__file__), "smart_edu_rag_full.json"), help="Path to full JSON export file")
    parser.add_argument("--drop", action="store_true", help="Drop existing collections before importing")
    args = parser.parse_args()

    if not os.path.exists(args.file):
        print(f"[ERROR] Không tìm thấy file: {args.file}", file=sys.stderr)
        sys.exit(1)

    with open(args.file, "r", encoding="utf-8") as f:
        dump = json_util.loads(f.read())

    client = MongoClient(args.uri, serverSelectionTimeoutMS=5000)
    db = client[args.db]

    collections = dump.get("collections", {})
    indexes = dump.get("indexes", {})

    print(f"[SmartEdu] Đang import vào MongoDB database '{args.db}' ({len(collections)} collections)...")
    for col_name, docs in collections.items():
        if args.drop and col_name in db.list_collection_names():
            db[col_name].drop()

        col = db[col_name]
        if docs:
            if args.drop:
                col.insert_many(docs, ordered=False)
                inserted = len(docs)
            else:
                inserted = 0
                for doc in docs:
                    if "_id" in doc:
                        res = col.replace_one({"_id": doc["_id"]}, doc, upsert=True)
                        if res.upserted_id is not None or res.modified_count > 0:
                            inserted += 1
                    else:
                        col.insert_one(doc)
                        inserted += 1
            print(f"  + {col_name}: {inserted} documents")
        else:
            if col_name not in db.list_collection_names():
                db.create_collection(col_name)
            print(f"  + {col_name}: 0 documents (đã tạo collection rỗng)")

        # Khôi phục index (bỏ qua _id_ mặc định)
        col_indexes = indexes.get(col_name, {})
        for idx_name, idx_meta in col_indexes.items():
            if idx_name == "_id_":
                continue
            keys = idx_meta.get("key")
            if not keys:
                continue
            opts = {"name": idx_name}
            if idx_meta.get("unique"):
                opts["unique"] = True
            if idx_meta.get("sparse"):
                opts["sparse"] = True
            if "expireAfterSeconds" in idx_meta:
                opts["expireAfterSeconds"] = idx_meta["expireAfterSeconds"]
            try:
                col.create_index(keys, **opts)
            except Exception as ex:
                print(f"    [WARN] Bỏ qua index {idx_name} trên {col_name}: {ex}")

    print("[SmartEdu] Hoàn tất import MongoDB thành công!")
    client.close()


if __name__ == "__main__":
    main()
