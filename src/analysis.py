import json
import logging
import os
from dataclasses import asdict

from privacy_policy_analyzer import Language
from privacy_policy_analyzer.analysis import DEFAULT_MODEL_CONFIGS
from privacy_policy_analyzer.patterns.en import (
    EN_DATE_PATTERN_CONFIG,
    EN_DURATION_PATTERN_CONFIG,
    EN_PATTERN_CONFIG,
    EN_SPLITTER_CONFIG,
)
from privacy_policy_analyzer.pipeline import CrawlError, Pipeline, PolicyResult
from privacy_policy_analyzer.report.flow import generate_context_map, generate_topic_map
from privacy_policy_analyzer.report.label import generate_svg_label
from privacy_policy_analyzer.report.readability import calculate_readability_scores
from privacy_policy_analyzer.report.score import create_score_report
from privacy_policy_analyzer.report.summary import create_summary_report
from privacy_policy_analyzer.shared.logging import set_logging

_pipeline: Pipeline | None = None


def _get_pipeline() -> Pipeline:
    if _pipeline is None:
        raise RuntimeError("Pipeline has not been initialized")
    return _pipeline


def init_pipeline() -> None:
    global _pipeline
    if _pipeline is not None:
        return

    set_logging(level=logging.DEBUG)

    _pipeline = Pipeline(
        language=Language.EN,
        model_configs=DEFAULT_MODEL_CONFIGS,
        splitter_configs=EN_SPLITTER_CONFIG,
        pattern_configs=EN_PATTERN_CONFIG,
        duration_pattern_configs=EN_DURATION_PATTERN_CONFIG,
        date_pattern_config=EN_DATE_PATTERN_CONFIG,
        onnx=False,
        cache_load_models=True,
    )


def run_pipeline(url: str, name: str) -> CrawlError | PolicyResult:
    pipeline = _get_pipeline()
    result = pipeline.run_with_url(name=name, url=url, language=Language.EN)
    return result


def save_analysis_result(policy: PolicyResult, folder: str):
    # create folder if it doesn't exist
    os.makedirs(folder, exist_ok=True)

    # save result to json file
    with open(f"{folder}/result.json", "w", encoding="utf-8") as f:
        json.dump(policy.to_json(), f, indent=2, default=str)

    # save lightweight metadata
    with open(f"{folder}/meta.json", "w", encoding="utf-8") as f:
        json.dump(
            {"name": os.path.basename(folder), "url": policy.source},
            f,
            indent=2,
        )

    include_contexts: list[str] = []
    exclude_contexts: list[str] = []
    summary = create_summary_report(policy.analyzed, include_contexts, exclude_contexts)

    scores = create_score_report(summary)
    readability = calculate_readability_scores(policy.text)
    topic_map_png = generate_topic_map(policy.analyzed)
    context_map_png = generate_context_map(policy.analyzed)
    label_svg = generate_svg_label(scores, summary, readability, policy.source)

    with open(f"{folder}/summary.json", "w", encoding="utf-8") as f:
        json.dump(asdict(summary), f, indent=2, default=str)

    with open(f"{folder}/topic_map.png", "wb") as f:
        f.write(topic_map_png)

    with open(f"{folder}/context_map.png", "wb") as f:
        f.write(context_map_png)

    with open(f"{folder}/label.svg", "w", encoding="utf-8") as f:
        f.write(label_svg)
