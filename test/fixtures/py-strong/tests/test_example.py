from src.example import greet


def test_greet() -> None:
    assert greet("agent") == "Hello, agent"
