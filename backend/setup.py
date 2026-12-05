"""Setup script for SecureAI Code Analyzer CLI.

Install in development mode:
    cd backend
    pip install -e .

This registers the `secureai` console command.
"""

from setuptools import setup, find_packages

setup(
    name="secureai-cli",
    version="1.0.0",
    description="SecureAI Code Analyzer — Production SAST CLI",
    author="SecureAI Team",
    python_requires=">=3.9",
    packages=find_packages(include=["cli", "cli.*", "engine", "engine.*"]),
    install_requires=[
        "pyyaml>=6.0",
    ],
    entry_points={
        "console_scripts": [
            "secureai=cli.cli:main",
        ],
    },
    classifiers=[
        "Programming Language :: Python :: 3",
        "Topic :: Security",
        "Topic :: Software Development :: Quality Assurance",
    ],
)
