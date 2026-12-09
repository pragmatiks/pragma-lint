from typing import Any


def label_items(items: Any) -> Any:
    labels = []
    for item in items:
        if item.kind == "a":
            label = "alpha"
        # ruleid: pra-if-chain-else-continue
        elif item.kind == "b":
            label = "beta"
        elif item.kind == "c":
            label = "gamma"
        else:
            continue
        labels.append(label)
    return labels


def label_known_items(items: Any) -> Any:
    labels = []
    for item in items:
        # ok: pra-if-chain-else-continue
        if item.kind == "a":
            label = "alpha"
        else:
            label = "other"
        labels.append(label)
    return labels
