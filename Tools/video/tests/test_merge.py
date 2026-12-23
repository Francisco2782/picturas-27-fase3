import merge


def test_merge_requires_two_sources(tmp_path):
    try:
        merge.merge_sources([str(tmp_path / "one.mp4")], str(tmp_path / "out.mp4"))
        assert False, "merge should reject one source"
    except merge.InvalidMerge:
        pass


def test_merge_rejects_duplicate_source(tmp_path):
    source = tmp_path / "source.mp4"
    source.write_bytes(b"not decoded here")
    try:
        merge.merge_sources([str(source), str(source)], str(tmp_path / "out.mp4"))
        assert False, "merge should reject duplicate sources"
    except merge.InvalidMerge:
        pass
