<?php
trait ActivityLog
{
    /**
     * Registro de actividades
     * 
     * Muestra una lista de las actividades realizadas por los usuarios en un rango de fechas.
     * 
     * @return void
     */
    public function ActivityLog()
    {
        $this->check_permissions('read', 'logs');
        $args = func_get_args();
        $options = array();
        for ($i = 1; $i < func_num_args(); $i = $i + 2) {
            $options[$args[$i - 1]] = $args[$i];
        }
        if (empty($options['from']) || empty($options['to'])) {
            $method = __FUNCTION__;
            $currentDate = Date('Y-m-d');
            header("Location: /{$this->module}/$method/from/$currentDate/to/$currentDate/");
            return;
        }
        $this->view->standard_list();
        $this->view->set([
            'title' => _("Activity log"),
            'print_title' => _("Activity log")
        ]);
        $this->view->data['nav'] = $this->view->render('main/nav', true);
        $this->view->data['print_header'] = $this->view->render('main/' . Session::get('options/page_header'), true);
        $this->view->data['from'] = Dates::dmy($options['from']);
        $this->view->data['to'] = Dates::dmy($options['to']);
        $this->view->data['content'] = $this->view->render('tools/activity_log', true);
        $this->view->render('main');
    }

    /**
     * Cargar tabla de registro de actividades
     * 
     * Devuelve, en formato JSON o en un archivo Excel, la lista de actividades realizadas por
     * los usuaios.
     * @param string $response El modo de respuesta (JSON o Excel)
     * 
     * @return void
     */
    public function log_table_loader($response = 'JSON')
    {
        $this->check_permissions('read', 'logs');
        $options = $_POST['options'];
        $from = $options['from'] ?? Date('Y-m-d');
        $from .= " 00:00:00";
        $to = $options['to'] ?? Date('Y-m-d');
        $to .= " 23:59:59";
        $logsModel = userLogsModel::select(
            userLogsModel::fields("*"),
            usersModel::fields("user_name"),
            appElementsModel::fields("singular_name", "element_gender", "unique_element")
        )
            ->join('users', 'user_id')
            ->join('app_elements', 'element_id')
            ->where('date_time', '>=', $from)
            ->where('date_time', '<=', $to)
            ->orderBy("date_time", "DESC");
        if (!empty($options['user'])) {
            $logsModel->where("users.user_id", $options['user']);
        }
        if (!empty($options['element'])) {
            $logsModel->where("app_elements.element_key", $options['element']);
        }
        $items = $logsModel->getAll();
        $actions = [
            1 => _("deleted"),
            2 => _("updated"),
            4 => _("created")
        ];
        foreach ($items as &$item) {
            $article = '';
            if ($item['unique_element'] == 0) {
                $first_character = substr($item['singular_name'], 0, 1);
                if (in_array($first_character, ["a", "e", "i", "o", "u"])) {
                    if ($item['element_gender'] == 'F') {
                        $article = _("femalean");
                    } else {
                        $article = _("malean");
                    }
                } else {
                    if ($item['element_gender'] == 'F') {
                        $article = _("femalea");
                    } else {
                        $article = _("malea");
                    }
                }
                $article .= " ";
            }
            $item['date_time'] = Date("d/m/Y h:ia", strtotime($item['date_time']));
            $item['description'] = $item['user_name'] . " " . $actions[$item['action_id']] . " " . $article . _($item['singular_name']) . ".";
        }
        unset($item);

        $data = [
            'content' => $items,
            'foot' => [
                'totalRecords' => count($items)
            ]
        ];
        if ($response == 'Excel') {
            excel::create_from_table([
                'title' => _("Activity log"),
                'headers' => [_("Date and time"), _("Activity description")],
                'fields' => ["date_time", "description"]
            ], "Activity_log_" . Date('YmdHis') . '.xlsx');
        } else {
            ApiResponse::success(data: $data);
        }
    }

    public function element_filter_loader()
    {
        $this->check_permissions('read', 'logs');
        $elements = appElementsModel::where("(is_deletable + is_creatable + is_deletable >= 1)")
            ->list("element_key", "element_name");
        foreach ($elements as &$element) {
            $element['text'] = _($element['text']);
        }
        unset($element);
        usort($elements, function ($a, $b) {
            return strcmp($a['text'], $b['text']);
        });
        ApiResponse::success(data: array_merge(
            [['id' => 0, 'text' => _("All elements")]],
            $elements
        ));
    }

    public function user_filter_loader()
    {
        $this->check_permissions('read', 'logs');
        ApiResponse::success(data: array_merge(
            [['id' => 0, 'text' => _("All users")]],
            usersModel::orderBy('text')
                ->list("user_id", "user_name")
        ));
    }
}
