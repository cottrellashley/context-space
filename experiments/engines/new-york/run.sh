#!/bin/bash
# runs one of these scripts apart from the folder of the downloaded data
exec python3 -I -c "import sys, runpy; sys.path.insert(0, '/tmp/hkp-ny/tool'); sys.argv = sys.argv[1:]; runpy.run_path('/tmp/hkp-ny/tool/' + sys.argv[0], run_name='__main__')" "$@"
